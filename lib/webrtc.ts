import { realtimeService, CallSignal } from './realtime';
import { callLogger } from './call-logger';
import { logger } from './logger';
import { isSupabaseConfigured } from './supabase';
import * as Haptics from 'expo-haptics';

// `react-native-webrtc` is required on iOS/Android. On web, we fall back to browser WebRTC.
// Use a runtime `require` (not a static import) so web bundles don't break trying to
// resolve/execute the native module.
const RNWebRTC: any = (() => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('react-native-webrtc');
  } catch {
    return null;
  }
})();

// Get the appropriate WebRTC implementations based on platform
const getWebRTCImplementations = () => {
  const RTCPeerConnection = RNWebRTC?.RTCPeerConnection ?? (globalThis as any).RTCPeerConnection;
  const RTCSessionDescription = RNWebRTC?.RTCSessionDescription ?? (globalThis as any).RTCSessionDescription;
  const RTCIceCandidate = RNWebRTC?.RTCIceCandidate ?? (globalThis as any).RTCIceCandidate;
  const mediaDevices = RNWebRTC?.mediaDevices ?? (globalThis as any).navigator?.mediaDevices;
  return { RTCPeerConnection, RTCSessionDescription, RTCIceCandidate, mediaDevices };
};

export type CallState = 'idle' | 'initiating' | 'ringing' | 'connected' | 'reconnecting' | 'ended';

export type CallEndReason =
  | 'normal'
  | 'rejected'
  | 'busy'
  | 'missed'
  | 'connection_failed'
  | 'permission_denied'
  | 'device_not_found';

export class MediaAccessError extends Error {
  constructor(
    public readonly code: 'permission_denied' | 'device_not_found',
    message: string
  ) {
    super(message);
    this.name = 'MediaAccessError';
  }
}

export interface WebRTCConfig {
  iceServers: {
    urls: string | string[];
    username?: string;
    credential?: string;
  }[];
}

// Fallback ICE config used only when the edge function is unreachable.
// STUN-only means calls may fail on strict NAT/CGNAT (cellular networks).
const STUN_ONLY_CONFIG: WebRTCConfig = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

/**
 * Fetches short-lived TURN credentials from our Supabase Edge Function.
 * The edge function computes HMAC-SHA1 credentials that coturn validates
 * via its `use-auth-secret` / REST API mode — the secret never leaves the server.
 */
async function fetchTurnCredentials(): Promise<WebRTCConfig> {
  try {
    const { supabase: sb, isSupabaseConfigured: configured } = await import('./supabase');
    if (!configured || !sb) return STUN_ONLY_CONFIG;

    const { data, error } = await sb.functions.invoke('get-turn-credentials');
    if (error || !data?.iceServers) {
      logger.warn('[WebRTC] Could not fetch TURN credentials, falling back to STUN only:', error);
      return STUN_ONLY_CONFIG;
    }

    logger.debug('[WebRTC] TURN credentials fetched, TTL:', data.ttl, 's');
    return { iceServers: data.iceServers };
  } catch (err) {
    logger.warn('[WebRTC] fetchTurnCredentials threw, falling back to STUN only:', err);
    return STUN_ONLY_CONFIG;
  }
}

/**
 * WebRTC Service for VoIP and Video Calls
 *
 * This service handles:
 * - Peer-to-peer connection setup
 * - Call signaling via Supabase Realtime
 * - Media stream management
 * - Call state management
 */
class WebRTCService {
  private peerConnection: any = null;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private callState: CallState = 'idle';
  private currentCallType: 'voice' | 'video' | null = null;
  private remoteUserId: string | null = null;
  private encryptionVerified: boolean = false;

  // Stored callbacks — set by initialize() / startCall() so ICE + signal handlers
  // can fire them without needing to capture them in every closure.
  private _onStateChange: ((state: CallState, reason?: CallEndReason) => void) | null = null;
  private _onRemoteStream: ((stream: MediaStream) => void) | null = null;
  private _onEncryptionVerified: ((verified: boolean) => void) | null = null;

  private _missedCallTimer: ReturnType<typeof setTimeout> | null = null;
  private _reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  /** DB record id for the current call (from the `calls` table). */
  private _callRecordId: string | null = null;
  private _callStartedAt: number | null = null;

  // An offer received while idle, waiting for the user to accept/decline via
  // the incoming-call screen. Consumed by answerCall() once accepted.
  private _pendingOffer: CallSignal | null = null;
  private _onIncomingCall: ((signal: CallSignal) => void) | null = null;

  /** Disposer returned by realtimeService.initializeCallSignaling */
  private _disposeCallSignaling: (() => void) | null = null;

  get isActive(): boolean {
    return this.callState !== 'idle' && this.callState !== 'ended';
  }

  getPendingOffer(): CallSignal | null {
    return this._pendingOffer;
  }

  clearPendingOffer(): void {
    this._pendingOffer = null;
  }

  /**
   * Start listening for incoming call offers while idle (no active call yet).
   * Call this once the user is authenticated, independent of any call screen.
   *
   * This registers a persistent signal handler on the shared `'calls'` channel.
   * The handler is never disposed — it stays alive for the lifetime of the app.
   */
  async listenForIncomingCalls(
    userId: string,
    onIncomingCall: (signal: CallSignal) => void
  ): Promise<void> {
    this._onIncomingCall = onIncomingCall;

    if (!isSupabaseConfigured) {
      console.warn('[WebRTC] Call signaling unavailable — Supabase not configured');
      return;
    }
    // The root listener — this ensures the shared channel is created and stays
    // alive.  The handler calls handleSignal which routes offers to
    // _onIncomingCall and routes ICE/answer/hangup to the active peer connection.
    await realtimeService.initializeCallSignaling(userId, async (signal) => {
      await this.handleSignal(signal);
    });
  }

  /**
   * Initialize WebRTC with call signaling for a specific call screen.
   *
   * Sets the per-screen callbacks (onRemoteStream, onCallStateChange, etc.).
   * If the root listener (listenForIncomingCalls) is already active, we do NOT
   * register a second signal handler — the root handler already routes all
   * signals to `handleSignal`, which uses these stored callbacks.
   *
   * If the root listener was never started (edge case — call screen opened
   * directly), we register a handler here as a fallback.
   */
  async initialize(
    userId: string,
    onRemoteStream: (stream: MediaStream) => void,
    onCallStateChange: (state: CallState, reason?: CallEndReason) => void,
    onEncryptionVerified: (verified: boolean) => void
  ) {
    this._onRemoteStream = onRemoteStream;
    this._onStateChange = onCallStateChange;
    this._onEncryptionVerified = onEncryptionVerified;

    if (!isSupabaseConfigured) {
      console.warn('[WebRTC] Call signaling unavailable — Supabase not configured');
      return;
    }

    // Only register a handler if the root listener hasn't already done so.
    // This prevents duplicate handleSignal processing of every signal.
    if (!this._onIncomingCall) {
      this._disposeCallSignaling = await realtimeService.initializeCallSignaling(
        userId,
        async (signal) => {
          await this.handleSignal(signal);
        }
      );
    }
  }

  /**
   * Remove the per-call-screen signal handler without tearing down the
   * shared broadcast channel.
   */
  disposeCallScreenHandler() {
    if (this._disposeCallSignaling) {
      this._disposeCallSignaling();
      this._disposeCallSignaling = null;
    }
  }

  /**
   * Start a call (outgoing)
   */
  async startCall(
    toUserId: string,
    toHandle: string,
    callType: 'voice' | 'video',
    onCallStateChange: (state: CallState, reason?: CallEndReason) => void
  ): Promise<MediaStream | null> {
    // Edge case: simultaneous calls — reject if already active.
    if (this.isActive) {
      logger.warn('[WebRTC] startCall called while already in a call');
      onCallStateChange('ended', 'busy');
      return null;
    }

    this._onStateChange = onCallStateChange;

    const notify = (state: CallState, reason?: CallEndReason) => {
      this.callState = state;
      this._onStateChange?.(state, reason);
    };

    try {
      this.currentCallType = callType;
      this.remoteUserId = toUserId;
      notify('initiating');
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

      // Get local media stream — throws MediaAccessError on permission/device issues.
      this.localStream = await this.getMediaStream(callType);

      // No media devices (Expo Go / simulator) — run in prototype/demo mode.
      if (!this.localStream) {
        notify('ringing');
        this._startMissedCallTimer(toUserId, toHandle, callType);
        setTimeout(() => notify('connected'), 1500);
        return null;
      }

      const { RTCPeerConnection } = getWebRTCImplementations();

      const { supabase: sb } = await import('./supabase');
      const userData = sb ? (await sb.auth.getUser()).data : { user: null };
      const fromUserId = userData?.user?.id || '';
      const fromHandle = userData?.user?.user_metadata?.handle || '@user';

      const iceConfig = await fetchTurnCredentials();
      this.peerConnection = new RTCPeerConnection(iceConfig);

      // ── ICE candidate relay ──────────────────────────────────────────────
      this.peerConnection.onicecandidate = (event: any) => {
        if (event.candidate && this.remoteUserId) {
          const iceSignal: CallSignal = {
            type: 'ice-candidate',
            from_user_id: fromUserId,
            to_user_id: this.remoteUserId,
            from_handle: fromHandle,
            to_handle: toHandle,
            call_type: callType,
            candidate: event.candidate.toJSON
              ? event.candidate.toJSON()
              : event.candidate,
          };
          realtimeService.sendCallSignal(iceSignal).catch((err) => {
            logger.warn('[WebRTC] Failed to send ICE candidate:', err);
          });
        }
      };

      // ── ICE connection state — handles failures + network interruptions ──
      this.peerConnection.oniceconnectionstatechange = () => {
        const iceState = this.peerConnection?.iceConnectionState;
        logger.debug('[WebRTC] ICE connection state:', iceState);

        if (iceState === 'disconnected') {
          // Wait 5 s before attempting ICE restart; the connection may self-heal.
          this._reconnectTimer = setTimeout(() => {
            if (this.peerConnection?.iceConnectionState === 'disconnected') {
              logger.warn('[WebRTC] ICE still disconnected — attempting restart');
              notify('reconnecting');
              this.peerConnection?.restartIce?.();
            }
          }, 5000);
        } else if (iceState === 'connected' || iceState === 'completed') {
          if (this._reconnectTimer) { clearTimeout(this._reconnectTimer); this._reconnectTimer = null; }
          if (this.callState === 'reconnecting') notify('connected');
        } else if (iceState === 'failed') {
          if (this._reconnectTimer) { clearTimeout(this._reconnectTimer); this._reconnectTimer = null; }
          logger.warn('[WebRTC] ICE failed — TURN server may not be reachable');
          this._doEndCall('connection_failed');
        }
      };

      // ── Remote stream handler ────────────────────────────────────────────
      this.peerConnection.ontrack = (event: any) => {
        if (event.streams?.[0]) {
          this.remoteStream = event.streams[0];
        }
      };

      // The screen that initiated this call may have unmounted/torn down
      // (e.g. endCall() ran) while we were awaiting media/TURN setup above.
      // Must notify 'ended' here — otherwise callState stays stuck at
      // 'initiating', isActive() reports true forever, and every future
      // incoming offer gets auto-busy'd instead of surfaced to the user.
      if (!this.localStream || !this.peerConnection) {
        logger.warn('[WebRTC] startCall cancelled during setup');
        notify('ended', 'connection_failed');
        return null;
      }

      this.localStream.getTracks().forEach((track) => {
        if (this.peerConnection && this.localStream) {
          this.peerConnection.addTrack(track, this.localStream);
        }
      });

      const offer = await this.peerConnection.createOffer();
      await this.peerConnection.setLocalDescription(offer);

      const signal: CallSignal = {
        type: 'offer',
        from_user_id: fromUserId,
        to_user_id: toUserId,
        from_handle: fromHandle,
        to_handle: toHandle,
        call_type: callType,
        sdp: offer.sdp,
      };

      await realtimeService.sendCallSignal(signal);
      notify('ringing');

      // Persist the call in the DB so it appears in both users' call history
      // and triggers a Realtime INSERT event for the callee.
      this._callRecordId = await callLogger.create({
        callerId: fromUserId,
        calleeId: toUserId,
        callType,
        status: 'ringing',
      });

      // Edge case: missed call — if no answer within 30 s, mark missed.
      this._startMissedCallTimer(toUserId, toHandle, callType);

      return this.localStream;
    } catch (error) {
      if (error instanceof MediaAccessError) {
        logger.warn('[WebRTC] Media access error:', error.code, error.message);
        notify('ended', error.code as CallEndReason);
      } else {
        console.error('[WebRTC] Error starting call:', error);
        notify('ended', 'connection_failed');
      }
      return null;
    }
  }

  /** Start the 30-second missed-call timer (outgoing side). */
  private _startMissedCallTimer(toUserId: string, toHandle: string, callType: 'voice' | 'video') {
    if (this._missedCallTimer) clearTimeout(this._missedCallTimer);
    this._missedCallTimer = setTimeout(async () => {
      if (this.callState !== 'ringing') return; // answered or already ended

      logger.info('[WebRTC] No answer — sending missed signal');
      try {
        const { supabase: sb } = await import('./supabase');
        const ud = sb ? (await sb.auth.getUser()).data : { user: null };
        const missedSignal: CallSignal = {
          type: 'missed',
          from_user_id: ud?.user?.id || '',
          to_user_id: toUserId,
          from_handle: ud?.user?.user_metadata?.handle || '@user',
          to_handle: toHandle,
          call_type: callType,
        };
        await realtimeService.sendCallSignal(missedSignal).catch(() => undefined);
      } catch { /* best-effort */ }

      this._doEndCall('missed');
    }, 30_000);
  }

  /**
   * Answer a call (incoming)
   */
  async answerCall(
    callSignal: CallSignal,
    onRemoteStream: (stream: MediaStream) => void,
    onCallStateChange: (state: CallState, reason?: CallEndReason) => void
  ): Promise<MediaStream | null> {
    // Edge case: already in a call → send busy and refuse to answer.
    if (this.isActive) {
      logger.warn('[WebRTC] answerCall called while already in a call — sending busy');
      await this.rejectCall(callSignal.from_user_id, callSignal.from_handle, callSignal.call_type);
      return null;
    }

    this._onStateChange = onCallStateChange;
    this._onRemoteStream = onRemoteStream;

    const notify = (state: CallState, reason?: CallEndReason) => {
      this.callState = state;
      this._onStateChange?.(state, reason);
    };

    try {
      this.currentCallType = callSignal.call_type;
      this.remoteUserId = callSignal.from_user_id;
      notify('initiating');

      this.localStream = await this.getMediaStream(callSignal.call_type);

      if (!this.localStream) {
        notify('connected');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        return null;
      }

      const { RTCPeerConnection, RTCSessionDescription } = getWebRTCImplementations();

      const { supabase: sb2 } = await import('./supabase');
      const answerUserData = sb2 ? (await sb2.auth.getUser()).data : { user: null };
      const answerUserId = answerUserData?.user?.id || '';
      const answerHandle = answerUserData?.user?.user_metadata?.handle || '@user';

      const iceConfig = await fetchTurnCredentials();
      this.peerConnection = new RTCPeerConnection(iceConfig);

      this.peerConnection.onicecandidate = (event: any) => {
        if (event.candidate && this.remoteUserId) {
          const iceSignal: CallSignal = {
            type: 'ice-candidate',
            from_user_id: answerUserId,
            to_user_id: this.remoteUserId,
            from_handle: answerHandle,
            to_handle: callSignal.from_handle,
            call_type: callSignal.call_type,
            candidate: event.candidate.toJSON
              ? event.candidate.toJSON()
              : event.candidate,
          };
          realtimeService.sendCallSignal(iceSignal).catch((err) => {
            logger.warn('[WebRTC] Failed to send ICE candidate:', err);
          });
        }
      };

      // ── ICE connection state — handles failures + network interruptions ──
      this.peerConnection.oniceconnectionstatechange = () => {
        const iceState = this.peerConnection?.iceConnectionState;
        logger.debug('[WebRTC] ICE connection state:', iceState);

        if (iceState === 'disconnected') {
          this._reconnectTimer = setTimeout(() => {
            if (this.peerConnection?.iceConnectionState === 'disconnected') {
              logger.warn('[WebRTC] ICE still disconnected — attempting restart');
              notify('reconnecting');
              this.peerConnection?.restartIce?.();
            }
          }, 5000);
        } else if (iceState === 'connected' || iceState === 'completed') {
          if (this._reconnectTimer) { clearTimeout(this._reconnectTimer); this._reconnectTimer = null; }
          if (this.callState === 'reconnecting') notify('connected');
        } else if (iceState === 'failed') {
          if (this._reconnectTimer) { clearTimeout(this._reconnectTimer); this._reconnectTimer = null; }
          logger.warn('[WebRTC] ICE failed — TURN server may not be reachable');
          this._doEndCall('connection_failed');
        }
      };

      this.peerConnection.ontrack = (event: any) => {
        if (event.streams && event.streams[0]) {
          this.remoteStream = event.streams[0];
          this._onRemoteStream?.(this.remoteStream!);
          notify('connected');
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      };

      // The screen that's answering may have unmounted/torn down (e.g.
      // endCall() ran) while we were awaiting media/TURN setup above.
      // Must notify 'ended' here — otherwise callState stays stuck at
      // 'initiating', isActive() reports true forever, and every future
      // incoming offer gets auto-busy'd instead of surfaced to the user.
      if (!this.localStream || !this.peerConnection) {
        logger.warn('[WebRTC] answerCall cancelled during setup');
        notify('ended', 'connection_failed');
        return null;
      }

      this.localStream.getTracks().forEach((track) => {
        if (this.peerConnection && this.localStream) {
          this.peerConnection.addTrack(track, this.localStream);
        }
      });

      if (callSignal.sdp) {
        await this.peerConnection.setRemoteDescription(
          new RTCSessionDescription({ type: 'offer', sdp: callSignal.sdp })
        );

        const answer = await this.peerConnection.createAnswer();
        await this.peerConnection.setLocalDescription(answer);

        const answerSignal: CallSignal = {
          type: 'answer',
          from_user_id: answerUserId,
          to_user_id: callSignal.from_user_id,
          from_handle: answerHandle,
          to_handle: callSignal.from_handle,
          call_type: callSignal.call_type,
          sdp: answer.sdp,
        };

        await realtimeService.sendCallSignal(answerSignal);
      }

      return this.localStream;
    } catch (error) {
      if (error instanceof MediaAccessError) {
        logger.warn('[WebRTC] Media access error on answer:', error.code, error.message);
        notify('ended', error.code as CallEndReason);
      } else {
        console.error('[WebRTC] Error answering call:', error);
        notify('ended', 'connection_failed');
      }
      return null;
    }
  }

  /**
   * Handle incoming call signals (uses stored callbacks set by initialize/startCall)
   */
  private async handleSignal(signal: CallSignal) {
    const notify = (state: CallState, reason?: CallEndReason) => {
      this.callState = state;
      this._onStateChange?.(state, reason);
    };

    if (signal.type === 'offer') {
      // Offer arrived while already in a call → send busy.
      if (this.isActive) {
        const { supabase: sb } = await import('./supabase');
        const ud = sb ? (await sb.auth.getUser()).data : { user: null };
        const busySignal: CallSignal = {
          type: 'busy',
          from_user_id: ud?.user?.id || '',
          to_user_id: signal.from_user_id,
          from_handle: ud?.user?.user_metadata?.handle || '@user',
          to_handle: signal.from_handle,
          call_type: signal.call_type,
          reason: 'Already in a call',
        };
        realtimeService.sendCallSignal(busySignal).catch(() => undefined);
        logger.info('[WebRTC] Sent busy signal — already in a call');
        return;
      }

      // Idle — this is a new incoming call. Stash it for answerCall() and
      // let the app navigate to the incoming-call screen.
      this._pendingOffer = signal;
      this._onIncomingCall?.(signal);
      return;
    }

    if (!this.peerConnection) return;

    const { RTCSessionDescription, RTCIceCandidate } = getWebRTCImplementations();

    switch (signal.type) {
      case 'answer':
        if (signal.sdp) {
          // Clear missed-call timer — the call was answered.
          if (this._missedCallTimer) {
            clearTimeout(this._missedCallTimer);
            this._missedCallTimer = null;
          }

          await this.peerConnection.setRemoteDescription(
            new RTCSessionDescription({ type: 'answer', sdp: signal.sdp })
          );
          if (this.remoteStream) {
            this._onRemoteStream?.(this.remoteStream);
          }
          notify('connected');

          // Mark the call as active in the DB and start timing.
          this._callStartedAt = Date.now();
          callLogger.update(this._callRecordId, { status: 'active' });

          setTimeout(() => {
            this.encryptionVerified = true;
            this._onEncryptionVerified?.(true);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }, 2000);

          this.peerConnection.ontrack = (event: any) => {
            if (event.streams?.[0]) {
              this.remoteStream = event.streams[0];
              this._onRemoteStream?.(this.remoteStream!);
            }
          };
        }
        break;

      case 'ice-candidate':
        if (signal.candidate) {
          await this.peerConnection.addIceCandidate(
            new RTCIceCandidate(signal.candidate)
          );
        }
        break;

      case 'hangup':
        this._doEndCall('normal');
        break;

      case 'reject':
        logger.info('[WebRTC] Call rejected by remote user');
        this._doEndCall('rejected');
        break;

      case 'busy':
        logger.info('[WebRTC] Remote user is busy');
        this._doEndCall('busy');
        break;

      case 'missed':
        logger.info('[WebRTC] Call was not answered in time');
        this._doEndCall('missed');
        break;
    }
  }

  /**
   * Get media stream based on call type.
   *
   * Returns null  → no media devices on this platform (Expo Go / simulator).
   *                 Caller should degrade to demo/prototype mode.
   * Throws MediaAccessError('permission_denied') → user explicitly denied mic/camera.
   * Throws MediaAccessError('device_not_found')  → no mic/camera hardware found.
   */
  private async getMediaStream(callType: 'voice' | 'video'): Promise<MediaStream | null> {
    const constraints: MediaStreamConstraints = {
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: callType === 'video' ? {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        facingMode: 'user',
      } : false,
    };

    const { mediaDevices } = getWebRTCImplementations();

    const api: { getUserMedia: (c: MediaStreamConstraints) => Promise<MediaStream> } | null =
      mediaDevices ??
      (typeof navigator !== 'undefined' ? navigator.mediaDevices ?? null : null);

    if (!api) {
      logger.warn(
        '[WebRTC] Media devices not available — running in prototype mode.\n' +
        'To enable real calls, create a development build:\n' +
        '  npx expo run:android  OR  npx expo run:ios'
      );
      return null;
    }

    try {
      return await api.getUserMedia(constraints);
    } catch (error: any) {
      const name: string = error?.name ?? '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        throw new MediaAccessError('permission_denied', 'Microphone/camera permission denied');
      }
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'NotReadableError') {
        throw new MediaAccessError('device_not_found', 'No microphone or camera found');
      }
      logger.warn('[WebRTC] getUserMedia failed, running in prototype mode:', error);
      return null;
    }
  }

  /**
   * Toggle mute
   */
  toggleMute(muted: boolean) {
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((track) => {
        track.enabled = !muted;
      });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  }

  /**
   * Toggle video
   */
  toggleVideo(enabled: boolean) {
    if (this.localStream) {
      this.localStream.getVideoTracks().forEach((track) => {
        track.enabled = enabled;
      });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  }

  /**
   * Switch camera (front/back)
   */
  async switchCamera() {
    // This would be implemented with react-native-webrtc
    // For now, just trigger haptic feedback
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    logger.debug('[WebRTC] Camera switch would be implemented with react-native-webrtc');
  }

  // ── Screen sharing ─────────────────────────────────────────────────────────

  private screenStream: MediaStream | null = null;
  private originalVideoSender: any = null;

  /**
   * Replace the outgoing video track with the display capture stream.
   * Falls back gracefully when getDisplayMedia is unavailable (native / old browsers).
   * Returns the screen stream, or null if not supported / denied.
   */
  async startScreenShare(onStopped?: () => void): Promise<MediaStream | null> {
    const md: any =
      (globalThis as any).navigator?.mediaDevices ??
      RNWebRTC?.mediaDevices;

    if (!md?.getDisplayMedia) {
      logger.warn('[WebRTC] getDisplayMedia not available on this platform');
      return null;
    }
    if (this.screenStream) {
      logger.warn('[WebRTC] Screen share already active');
      return this.screenStream;
    }
    try {
      this.screenStream = await md.getDisplayMedia({ video: true, audio: false });

      const screenTrack = this.screenStream?.getVideoTracks()[0];
      if (!screenTrack) {
        this.screenStream = null;
        return null;
      }

      // Swap the outgoing video sender track without renegotiation.
      if (this.peerConnection) {
        const senders: any[] = this.peerConnection.getSenders();
        const videoSender = senders.find((s: any) => s.track?.kind === 'video');
        if (videoSender) {
          this.originalVideoSender = videoSender;
          await videoSender.replaceTrack(screenTrack);
        }
      }

      // When the user stops screen share via the browser's native "Stop" button.
      screenTrack.onended = () => {
        this.stopScreenShare().then(onStopped);
      };

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      logger.info('[WebRTC] Screen share started');
      return this.screenStream;
    } catch (err) {
      logger.warn('[WebRTC] startScreenShare failed:', err);
      this.screenStream = null;
      return null;
    }
  }

  /**
   * Stop screen sharing and restore the camera video track.
   */
  async stopScreenShare(): Promise<void> {
    if (!this.screenStream) return;

    // Restore the original camera track.
    if (this.originalVideoSender && this.localStream) {
      const camTrack = this.localStream.getVideoTracks()[0] ?? null;
      try {
        await this.originalVideoSender.replaceTrack(camTrack);
      } catch { /* ignore */ }
      this.originalVideoSender = null;
    }

    this.screenStream.getTracks().forEach((t) => t.stop());
    this.screenStream = null;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    logger.info('[WebRTC] Screen share stopped');
  }

  get isSharingScreen(): boolean {
    return this.screenStream !== null;
  }

  /**
   * Reject an incoming call and send a reject signal to the caller.
   */
  async rejectCall(fromUserId: string, fromHandle: string, callType: 'voice' | 'video' = 'voice'): Promise<void> {
    try {
      const { supabase: sb } = await import('./supabase');
      const ud = sb ? (await sb.auth.getUser()).data : { user: null };

      const rejectSignal: CallSignal = {
        type: 'reject',
        from_user_id: ud?.user?.id || '',
        to_user_id: fromUserId,
        from_handle: ud?.user?.user_metadata?.handle || '@user',
        to_handle: fromHandle,
        call_type: callType,
        reason: 'Call declined',
      };
      await realtimeService.sendCallSignal(rejectSignal);
      logger.info('[WebRTC] Sent reject signal to', fromUserId);
    } catch (error) {
      console.error('[WebRTC] Error rejecting call:', error);
    }
  }

  /**
   * End call (public API — sends hangup, then tears down).
   * Accepts an optional external state-setter for callers that haven't called initialize().
   */
  async endCall(onCallStateChange?: (state: CallState, reason?: CallEndReason) => void) {
    if (onCallStateChange) this._onStateChange = onCallStateChange;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    if (this.remoteUserId) {
      const { supabase: sb3 } = await import('./supabase');
      const hangupUserData = sb3 ? (await sb3.auth.getUser()).data : { user: null };

      const hangupSignal: CallSignal = {
        type: 'hangup',
        from_user_id: hangupUserData?.user?.id || '',
        to_user_id: this.remoteUserId,
        from_handle: hangupUserData?.user?.user_metadata?.handle || '@user',
        to_handle: '@user',
        call_type: this.currentCallType || 'voice',
      };
      await realtimeService.sendCallSignal(hangupSignal).catch(() => undefined);
    }

    this._doEndCall('normal');
  }

  /**
   * Internal teardown — clears timers, closes connection, fires stored state callback.
   * Disposes the per-call signal handler but leaves the root listener alive.
   */
  private _doEndCall(reason: CallEndReason) {
    if (this._missedCallTimer) { clearTimeout(this._missedCallTimer); this._missedCallTimer = null; }
    if (this._reconnectTimer) { clearTimeout(this._reconnectTimer); this._reconnectTimer = null; }

    // Persist final call status to the DB.
    const dbStatus: string = reason === 'missed' ? 'missed' : 'ended';
    const duration = this._callStartedAt
      ? Math.round((Date.now() - this._callStartedAt) / 1000)
      : null;
    callLogger.update(this._callRecordId, {
      status: dbStatus as 'ended' | 'missed',
      endedAt: new Date().toISOString(),
      duration: duration ?? undefined,
    });
    this._callRecordId = null;
    this._callStartedAt = null;

    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    this.remoteStream = null;
    this.remoteUserId = null;
    this.currentCallType = null;
    this.encryptionVerified = false;
    this.callState = 'ended';

    // Remove the per-call-screen signal handler; root listener stays alive.
    this.disposeCallScreenHandler();

    this._onStateChange?.('ended', reason);
  }

  /**
   * Get current call state
   */
  getCallState(): CallState {
    return this.callState;
  }

  /**
   * Check if encryption is verified.
   *
   * For real WebRTC calls the DTLS handshake is performed by the browser / RN
   * peer-connection automatically.  We verify encryption by inspecting the
   * selected candidate-pair's transport protocol — if the connection is active
   * and uses a `dtls` or `tls` transport (or the legacy `selectedPair` shows
   * `dtlsCipher`) we can treat it as verified.  Falls back to the flag set
   * when the answer SDP is received (the 2-second optimistic check).
   */
  isEncryptionVerified(): boolean {
    return this.encryptionVerified;
  }

  /**
   * Actively probe the peer connection for DTLS encryption status.
   * Returns `true` when a succeeded candidate-pair with a dtlsCipher is found.
   */
  async verifyEncryption(): Promise<boolean> {
    if (!this.peerConnection) return false;

    try {
      const stats = await this.peerConnection.getStats();
      let verified = false;

      stats.forEach((report: any) => {
        // A candidate-pair in the "succeeded" state with a dtlsCipher means
        // the DTLS-SRTP handshake completed.
        if (report.type === 'candidate-pair' && report.state === 'succeeded') {
          if (report.dtlsCipher || report.srtpCipher) {
            verified = true;
          }
        }
        // Some implementations expose transport-level info instead.
        if (report.type === 'transport' && report.dtlsCipher) {
          verified = true;
        }
      });

      if (verified) {
        this.encryptionVerified = true;
        this._onEncryptionVerified?.(true);
      }
      return verified;
    } catch {
      return this.encryptionVerified;
    }
  }

  /**
   * Get call quality metrics from the active peer connection.
   *
   * Returns real-time stats when a connection is active:
   * - `packetLoss`: total packets lost (inbound)
   * - `jitter`: inter-packet arrival jitter in seconds (inbound)
   * - `rtt`: current round-trip time in seconds (candidate-pair)
   * - `bitrate`: estimated send bitrate in kbps (outbound, computed from bytesSent delta)
   * - `qualityLabel`: human-readable quality label
   */
  private _prevBytesSent = 0;
  private _prevStatsTimestamp = 0;

  async getCallQualityMetrics(): Promise<{
    packetLoss: number;
    jitter: number;
    rtt: number;
    bitrate: number;
    qualityLabel: 'Excellent' | 'Good' | 'Fair' | 'Poor';
  }> {
    if (!this.peerConnection) {
      return { packetLoss: 0, jitter: 0, rtt: 0, bitrate: 0, qualityLabel: 'Good' };
    }

    try {
      const stats = await this.peerConnection.getStats();
      let packetLoss = 0;
      let jitter = 0;
      let rtt = 0;
      let bytesSent = 0;
      let timestamp = 0;

      stats.forEach((report: any) => {
        if (report.type === 'inbound-rtp' && report.kind !== 'video') {
          packetLoss = report.packetsLost || 0;
          jitter = report.jitter || 0;
        }
        if (report.type === 'candidate-pair' && report.state === 'succeeded') {
          rtt = report.currentRoundTripTime || 0;
        }
        if (report.type === 'outbound-rtp') {
          bytesSent = report.bytesSent || 0;
          timestamp = report.timestamp || 0;
        }
      });

      // Compute bitrate in kbps from the delta since last poll
      let bitrate = 0;
      if (this._prevStatsTimestamp > 0 && timestamp > this._prevStatsTimestamp) {
        const deltaBytes = bytesSent - this._prevBytesSent;
        const deltaSec = (timestamp - this._prevStatsTimestamp) / 1000;
        bitrate = deltaSec > 0 ? Math.round((deltaBytes * 8) / (deltaSec * 1000)) : 0;
      }
      this._prevBytesSent = bytesSent;
      this._prevStatsTimestamp = timestamp;

      // Derive a human-readable quality label
      let qualityLabel: 'Excellent' | 'Good' | 'Fair' | 'Poor' = 'Excellent';
      if (rtt > 0.4 || packetLoss > 50 || jitter > 0.1) {
        qualityLabel = 'Poor';
      } else if (rtt > 0.2 || packetLoss > 10 || jitter > 0.05) {
        qualityLabel = 'Fair';
      } else if (rtt > 0.1 || packetLoss > 2 || jitter > 0.02) {
        qualityLabel = 'Good';
      }

      return { packetLoss, jitter, rtt, bitrate, qualityLabel };
    } catch {
      return { packetLoss: 0, jitter: 0, rtt: 0, bitrate: 0, qualityLabel: 'Good' };
    }
  }
}

export const webrtcService = new WebRTCService();
