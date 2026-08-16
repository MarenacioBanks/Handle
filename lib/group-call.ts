/**
 * Group Call Service — Mesh WebRTC
 *
 * Supports up to MAX_PARTICIPANTS peers using a full-mesh topology:
 * every participant holds a direct RTCPeerConnection to every other.
 * For larger groups an SFU (e.g. LiveKit, mediasoup) would be more
 * efficient, but mesh is simpler and avoids a media server for small rooms.
 *
 * Signaling channel: Supabase Realtime broadcast on channel
 *   `group-call:<roomId>`
 *
 * Message envelope:
 *   { type: 'offer' | 'answer' | 'ice' | 'join' | 'leave'
 *     from: userId, to?: userId, payload: ... }
 */

import { supabase, isSupabaseConfigured } from './supabase';
import { logger } from './logger';

const MAX_PARTICIPANTS = 6;

// ── WebRTC shim (same pattern as lib/webrtc.ts) ───────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const RNWebRTC: any = (() => {
  try { return require('react-native-webrtc'); } catch { return null; }
})();

const getRTCPeerConnection = () =>
  RNWebRTC?.RTCPeerConnection ?? (globalThis as any).RTCPeerConnection;

const getRTCSessionDescription = () =>
  RNWebRTC?.RTCSessionDescription ?? (globalThis as any).RTCSessionDescription;

const getRTCIceCandidate = () =>
  RNWebRTC?.RTCIceCandidate ?? (globalThis as any).RTCIceCandidate;

const getMediaDevices = () =>
  RNWebRTC?.mediaDevices ?? (globalThis as any).navigator?.mediaDevices;

// ── ICE config ─────────────────────────────────────────────────────────────

const STUN_CONFIG = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

// ── Types ──────────────────────────────────────────────────────────────────

export interface GroupParticipant {
  userId: string;
  handle: string;
  stream: MediaStream | null;
  isMuted: boolean;
  isVideoOff: boolean;
  isSpeaking: boolean;
}

type GroupCallEvent =
  | { type: 'participant-joined'; participant: GroupParticipant }
  | { type: 'participant-left'; userId: string }
  | { type: 'stream-updated'; userId: string; stream: MediaStream }
  | { type: 'speaking-changed'; userId: string; isSpeaking: boolean }
  | { type: 'error'; message: string };

type EventCallback = (event: GroupCallEvent) => void;

interface PeerEntry {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pc: any;
  remoteStream: MediaStream | null;
}

// ── Service ────────────────────────────────────────────────────────────────

class GroupCallService {
  private roomId: string | null = null;
  private localUserId: string | null = null;
  private localHandle: string = '@user';
  private localStream: MediaStream | null = null;
  private peers: Map<string, PeerEntry> = new Map();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private channel: any = null;
  private onEvent: EventCallback | null = null;
  private participants: Map<string, GroupParticipant> = new Map();
  private speakingDetectors: Map<string, ReturnType<typeof setInterval>> = new Map();

  get isInCall(): boolean {
    return this.roomId !== null;
  }

  getParticipants(): GroupParticipant[] {
    return Array.from(this.participants.values());
  }

  getLocalStream(): MediaStream | null {
    return this.localStream;
  }

  /**
   * Join a group call room. Creates or joins an existing room.
   * @param roomId   Unique room identifier (share this to invite others)
   * @param userId   Current user's Supabase auth UID
   * @param handle   Current user's display handle
   * @param callType 'voice' | 'video'
   * @param onEvent  Callback for participant/stream events
   */
  async join(
    roomId: string,
    userId: string,
    handle: string,
    callType: 'voice' | 'video',
    onEvent: EventCallback
  ): Promise<MediaStream | null> {
    if (!isSupabaseConfigured || !supabase) {
      onEvent({ type: 'error', message: 'Supabase not configured' });
      return null;
    }

    if (this.roomId) await this.leave();

    this.roomId = roomId;
    this.localUserId = userId;
    this.localHandle = handle;
    this.onEvent = onEvent;

    // Acquire local media.
    this.localStream = await this._getMedia(callType);

    // Subscribe to the room signaling channel.
    this.channel = supabase.channel(`group-call:${roomId}`, {
      config: { broadcast: { self: false } },
    });

    this.channel
      .on('broadcast', { event: 'signal' }, ({ payload }: any) => {
        this._handleSignal(payload);
      })
      .subscribe((status: string) => {
        if (status === 'SUBSCRIBED') {
          // Announce presence so existing peers initiate offers to us.
          this._broadcast({ type: 'join', from: userId, handle });
        }
      });

    return this.localStream;
  }

  async leave(): Promise<void> {
    if (this.localUserId) {
      this._broadcast({ type: 'leave', from: this.localUserId });
    }

    // Teardown all peer connections.
    for (const [uid, entry] of this.peers) {
      try { entry.pc.close(); } catch { /* ignore */ }
      this.peers.delete(uid);
    }

    // Stop local tracks.
    this.localStream?.getTracks().forEach((t) => t.stop());
    this.localStream = null;

    // Clear speaking detectors.
    for (const timer of this.speakingDetectors.values()) clearInterval(timer);
    this.speakingDetectors.clear();

    // Unsubscribe from channel.
    if (this.channel) {
      await supabase?.removeChannel(this.channel).catch(() => {});
      this.channel = null;
    }

    this.roomId = null;
    this.localUserId = null;
    this.participants.clear();
    this.onEvent = null;
  }

  toggleMute(muted: boolean) {
    this.localStream?.getAudioTracks().forEach((t) => { t.enabled = !muted; });
  }

  toggleVideo(enabled: boolean) {
    this.localStream?.getVideoTracks().forEach((t) => { t.enabled = enabled; });
  }

  // ── Signaling ──────────────────────────────────────────────────────────────

  private async _handleSignal(msg: any) {
    if (!this.localUserId) return;
    if (msg.from === this.localUserId) return; // ignore own messages

    switch (msg.type) {
      case 'join': {
        // A new peer joined — we are the initiator, send them an offer.
        if (this.participants.size >= MAX_PARTICIPANTS) {
          logger.warn('[GroupCall] Room full, ignoring join from', msg.from);
          return;
        }
        this._addParticipant(msg.from, msg.handle ?? msg.from);
        await this._createOffer(msg.from);
        break;
      }
      case 'offer': {
        if (msg.to !== this.localUserId) return;
        this._addParticipant(msg.from, msg.handle ?? msg.from);
        await this._handleOffer(msg.from, msg.sdp);
        break;
      }
      case 'answer': {
        if (msg.to !== this.localUserId) return;
        await this._handleAnswer(msg.from, msg.sdp);
        break;
      }
      case 'ice': {
        if (msg.to !== this.localUserId) return;
        await this._handleIce(msg.from, msg.candidate);
        break;
      }
      case 'leave': {
        this._removePeer(msg.from);
        this.participants.delete(msg.from);
        this.onEvent?.({ type: 'participant-left', userId: msg.from });
        break;
      }
    }
  }

  private _addParticipant(userId: string, handle: string) {
    if (!this.participants.has(userId)) {
      const p: GroupParticipant = { userId, handle, stream: null, isMuted: false, isVideoOff: false, isSpeaking: false };
      this.participants.set(userId, p);
      this.onEvent?.({ type: 'participant-joined', participant: p });
    }
  }

  private async _createOffer(toUserId: string) {
    const pc = this._createPeerConnection(toUserId);
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      this._broadcast({
        type: 'offer',
        from: this.localUserId!,
        to: toUserId,
        sdp: offer.sdp,
        handle: this.localHandle,
      });
    } catch (err) {
      logger.error('[GroupCall] createOffer failed:', err);
    }
  }

  private async _handleOffer(fromUserId: string, sdp: string) {
    const RTCSessionDescription = getRTCSessionDescription();
    const pc = this._createPeerConnection(fromUserId);
    try {
      await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp }));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this._broadcast({
        type: 'answer',
        from: this.localUserId!,
        to: fromUserId,
        sdp: answer.sdp,
      });
    } catch (err) {
      logger.error('[GroupCall] handleOffer failed:', err);
    }
  }

  private async _handleAnswer(fromUserId: string, sdp: string) {
    const RTCSessionDescription = getRTCSessionDescription();
    const entry = this.peers.get(fromUserId);
    if (!entry) return;
    try {
      await entry.pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp }));
    } catch (err) {
      logger.error('[GroupCall] handleAnswer failed:', err);
    }
  }

  private async _handleIce(fromUserId: string, candidate: any) {
    const RTCIceCandidate = getRTCIceCandidate();
    const entry = this.peers.get(fromUserId);
    if (!entry) return;
    try {
      await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (err) {
      logger.warn('[GroupCall] addIceCandidate failed:', err);
    }
  }

  // ── Peer connection factory ────────────────────────────────────────────────

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private _createPeerConnection(remoteUserId: string): any {
    this._removePeer(remoteUserId); // clean up any stale PC
    const RTCPeerConnection = getRTCPeerConnection();
    const pc = new RTCPeerConnection(STUN_CONFIG);

    // Add local tracks.
    this.localStream?.getTracks().forEach((track) => {
      pc.addTrack(track, this.localStream!);
    });

    pc.onicecandidate = (event: any) => {
      if (event.candidate) {
        this._broadcast({
          type: 'ice',
          from: this.localUserId!,
          to: remoteUserId,
          candidate: event.candidate.toJSON?.() ?? event.candidate,
        });
      }
    };

    pc.ontrack = (event: any) => {
      if (!event.streams?.[0]) return;
      const entry = this.peers.get(remoteUserId);
      if (entry) entry.remoteStream = event.streams[0];

      const participant = this.participants.get(remoteUserId);
      if (participant) {
        participant.stream = event.streams[0];
        this.participants.set(remoteUserId, participant);
      }
      this.onEvent?.({ type: 'stream-updated', userId: remoteUserId, stream: event.streams[0] });
      this._startSpeakingDetector(remoteUserId, event.streams[0]);
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed') {
        logger.warn('[GroupCall] ICE failed for peer', remoteUserId);
      }
    };

    this.peers.set(remoteUserId, { pc, remoteStream: null });
    return pc;
  }

  private _removePeer(userId: string) {
    const entry = this.peers.get(userId);
    if (entry) {
      try { entry.pc.close(); } catch { /* ignore */ }
      this.peers.delete(userId);
    }
    const timer = this.speakingDetectors.get(userId);
    if (timer) {
      clearInterval(timer);
      this.speakingDetectors.delete(userId);
    }
  }

  // ── Speaking detection via Web Audio AnalyserNode ─────────────────────────

  private _startSpeakingDetector(userId: string, stream: MediaStream) {
    const AudioContext = (globalThis as any).AudioContext ?? (globalThis as any).webkitAudioContext;
    if (!AudioContext) return;
    try {
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const timer = setInterval(() => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((s, v) => s + v, 0) / data.length;
        const isSpeaking = avg > 15;
        const p = this.participants.get(userId);
        if (p && p.isSpeaking !== isSpeaking) {
          p.isSpeaking = isSpeaking;
          this.participants.set(userId, p);
          this.onEvent?.({ type: 'speaking-changed', userId, isSpeaking });
        }
      }, 100);

      this.speakingDetectors.set(userId, timer);
    } catch {
      // Non-fatal — speaking detection is best-effort.
    }
  }

  // ── Supabase broadcast helpers ─────────────────────────────────────────────

  private _broadcast(payload: object) {
    this.channel?.send({ type: 'broadcast', event: 'signal', payload }).catch((err: any) => {
      logger.warn('[GroupCall] broadcast failed:', err);
    });
  }

  // ── Media ──────────────────────────────────────────────────────────────────

  private async _getMedia(callType: 'voice' | 'video'): Promise<MediaStream | null> {
    const md = getMediaDevices();
    if (!md?.getUserMedia) return null;
    try {
      return await md.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: callType === 'video' ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
      });
    } catch {
      return null;
    }
  }
}

export const groupCallService = new GroupCallService();
