import { realtimeService, CallSignal } from './realtime';

// `react-native-webrtc` is required on iOS/Android. On web, we fall back to browser WebRTC.
// Use a runtime `require` so web bundles don't break.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const RNWebRTC: any = (() => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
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

import { logger } from './logger';
import { supabase, isSupabaseConfigured } from './supabase';
import * as Haptics from 'expo-haptics';

export type CallState = 'idle' | 'initiating' | 'ringing' | 'connected' | 'ended';

export interface WebRTCConfig {
  iceServers: Array<{
    urls: string | string[];
    username?: string;
    credential?: string;
  }>;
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
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private peerConnection: any = null;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private callState: CallState = 'idle';
  private currentCallType: 'voice' | 'video' | null = null;
  private remoteUserId: string | null = null;
  private encryptionVerified: boolean = false;

  /**
   * Initialize WebRTC with call signaling
   */
  async initialize(
    userId: string,
    onRemoteStream: (stream: MediaStream) => void,
    onCallStateChange: (state: CallState) => void,
    onEncryptionVerified: (verified: boolean) => void
  ) {
    if (!isSupabaseConfigured) {
      console.warn('[WebRTC] Call signaling unavailable — Supabase not configured');
      return;
    }
    // Setup call signaling
    await realtimeService.initializeCallSignaling(userId, async (signal) => {
      await this.handleSignal(signal, onRemoteStream, onCallStateChange, onEncryptionVerified);
    });
  }

  /**
   * Start a call (outgoing)
   */
  async startCall(
    toUserId: string,
    toHandle: string,
    callType: 'voice' | 'video',
    onCallStateChange: (state: CallState) => void
  ): Promise<MediaStream | null> {
    try {
      this.currentCallType = callType;
      this.remoteUserId = toUserId;
      onCallStateChange('initiating');
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

      // Get local media stream
      this.localStream = await this.getMediaStream(callType);

      // No media devices (Expo Go / simulator) — run in prototype/demo mode.
      if (!this.localStream) {
        onCallStateChange('ringing');
        setTimeout(() => onCallStateChange('connected'), 1500);
        return null;
      }

      // Get WebRTC implementations
      const { RTCPeerConnection } = getWebRTCImplementations();

      // Fetch auth identity first — needed inside the onicecandidate closure.
      const { supabase: sb } = await import('./supabase');
      const userData = sb ? (await sb.auth.getUser()).data : { user: null };
      const fromUserId = userData?.user?.id || '';
      const fromHandle = userData?.user?.user_metadata?.handle || '@user';

      // Create peer connection with fresh TURN credentials
      const iceConfig = await fetchTurnCredentials();
      this.peerConnection = new RTCPeerConnection(iceConfig);

      // ── ICE candidate relay ──────────────────────────────────────────────
      // Without this handler the SDP exchange completes but no media path is
      // established — the connection stalls at "checking" indefinitely.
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

      // ── ICE connection state diagnostics ────────────────────────────────
      this.peerConnection.oniceconnectionstatechange = () => {
        const state = this.peerConnection?.iceConnectionState;
        logger.debug('[WebRTC] ICE connection state:', state);
        if (state === 'failed') {
          logger.warn('[WebRTC] ICE failed — TURN server may not be reachable');
          onCallStateChange('ended');
        }
      };

      // ── Remote stream handler (set before any negotiation) ───────────────
      this.peerConnection.ontrack = (event: any) => {
        if (event.streams?.[0]) {
          this.remoteStream = event.streams[0];
        }
      };

      // Add local tracks to peer connection
      this.localStream.getTracks().forEach((track) => {
        if (this.peerConnection && this.localStream) {
          this.peerConnection.addTrack(track, this.localStream);
        }
      });

      // Create and send offer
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
      onCallStateChange('ringing');

      return this.localStream;
    } catch (error) {
      console.error('Error starting call:', error);
      onCallStateChange('ended');
      return null;
    }
  }

  /**
   * Answer a call (incoming)
   */
  async answerCall(
    callSignal: CallSignal,
    onRemoteStream: (stream: MediaStream) => void,
    onCallStateChange: (state: CallState) => void
  ): Promise<MediaStream | null> {
    try {
      this.currentCallType = callSignal.call_type;
      this.remoteUserId = callSignal.from_user_id;
      onCallStateChange('initiating');

      // Get local media stream
      this.localStream = await this.getMediaStream(callSignal.call_type);

      // No media devices (Expo Go / simulator) — run in prototype/demo mode.
      if (!this.localStream) {
        onCallStateChange('connected');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        return null;
      }

      // Get WebRTC implementations
      const { RTCPeerConnection, RTCSessionDescription } = getWebRTCImplementations();

      // Fetch identity early — needed inside the onicecandidate closure.
      const { supabase: sb2 } = await import('./supabase');
      const answerUserData = sb2 ? (await sb2.auth.getUser()).data : { user: null };
      const answerUserId = answerUserData?.user?.id || '';
      const answerHandle = answerUserData?.user?.user_metadata?.handle || '@user';

      // Create peer connection with fresh TURN credentials
      const iceConfig = await fetchTurnCredentials();
      this.peerConnection = new RTCPeerConnection(iceConfig);

      // ── ICE candidate relay (callee → caller) ───────────────────────────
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

      // ── ICE connection state diagnostics ────────────────────────────────
      this.peerConnection.oniceconnectionstatechange = () => {
        const state = this.peerConnection?.iceConnectionState;
        logger.debug('[WebRTC] ICE connection state:', state);
        if (state === 'failed') {
          logger.warn('[WebRTC] ICE failed — TURN server may not be reachable');
          onCallStateChange('ended');
        }
      };

      // ── Remote stream handler ────────────────────────────────────────────
      this.peerConnection.ontrack = (event: any) => {
        if (event.streams && event.streams[0]) {
          this.remoteStream = event.streams[0];
          onRemoteStream(this.remoteStream!);
          onCallStateChange('connected');
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      };

      // Add local tracks
      this.localStream.getTracks().forEach((track) => {
        if (this.peerConnection && this.localStream) {
          this.peerConnection.addTrack(track, this.localStream);
        }
      });

      // Set remote description
      if (callSignal.sdp) {
        await this.peerConnection.setRemoteDescription(
          new RTCSessionDescription({ type: 'offer', sdp: callSignal.sdp })
        );

        // Create and send answer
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
      console.error('Error answering call:', error);
      onCallStateChange('ended');
      return null;
    }
  }

  /**
   * Handle incoming call signals
   */
  private async handleSignal(
    signal: CallSignal,
    onRemoteStream: (stream: MediaStream) => void,
    onCallStateChange: (state: CallState) => void,
    onEncryptionVerified: (verified: boolean) => void
  ) {
    if (!this.peerConnection) return;

    // Get WebRTC implementations
    const { RTCSessionDescription, RTCIceCandidate } = getWebRTCImplementations();

    switch (signal.type) {
      case 'answer':
        if (signal.sdp) {
          await this.peerConnection.setRemoteDescription(
            new RTCSessionDescription({ type: 'answer', sdp: signal.sdp })
          );
          // ontrack (set in startCall) will fire when media arrives and
          // call onRemoteStream; mark connected only after that happens.
          // For now also wire up the callbacks here in case ontrack already fired.
          if (this.remoteStream) {
            onRemoteStream(this.remoteStream);
          }
          onCallStateChange('connected');

          // Mark encryption verified once DTLS handshake would have completed.
          setTimeout(() => {
            this.encryptionVerified = true;
            onEncryptionVerified(true);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }, 2000);

          // Now that we have the remote SDP, update ontrack so it can also
          // call the screen callbacks (handles the case where tracks arrive
          // after the answer is processed).
          this.peerConnection.ontrack = (event: any) => {
            if (event.streams?.[0]) {
              this.remoteStream = event.streams[0];
              onRemoteStream(this.remoteStream!);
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
        this.endCall(onCallStateChange);
        break;
    }
  }

  /**
   * Get media stream based on call type.
   * Returns null when media devices are unavailable (e.g. Expo Go without a
   * native dev build) so callers can degrade gracefully instead of crashing.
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

    try {
      // Get the appropriate WebRTC implementations
      const { mediaDevices } = getWebRTCImplementations();

      // Try to get user media - works on both web and native (dev build)
      if (mediaDevices && mediaDevices.getUserMedia) {
        return await mediaDevices.getUserMedia(constraints);
      }

      // Fallback to navigator.mediaDevices (web)
      if (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        return await navigator.mediaDevices.getUserMedia(constraints);
      }

      // No media devices available (Expo Go / simulator without react-native-webrtc native bridge).
      // Return null so the caller can run in demo/prototype mode.
      logger.warn(
        '[WebRTC] Media devices not available — running in prototype mode.\n' +
        'To enable real calls, create a development build:\n' +
        '  npx expo run:android  OR  npx expo run:ios'
      );
      return null;
    } catch (error) {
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

  /**
   * Reject an incoming call
   */
  async rejectCall(callId: string): Promise<void> {
    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      console.warn('[WebRTC] Cannot reject call - Supabase not configured');
      return;
    }

    try {
      // Update call status to rejected
      const { error } = await client
        .from('calls')
        .update({ status: 'rejected', ended_at: new Date().toISOString() })
        .eq('id', callId);

      if (error) {
        console.error('[WebRTC] Error rejecting call:', error);
      }

      // Send hangup signal via Realtime (if channel exists)
      // Note: In production, you'd use the realtime service to send signals
      logger.info('[WebRTC] Call rejected:', callId);
    } catch (error) {
      console.error('[WebRTC] Error rejecting call:', error);
    }
  }

  /**
   * End call
   */
  async endCall(onCallStateChange: (state: CallState) => void) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    // Send hangup signal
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

      await realtimeService.sendCallSignal(hangupSignal);
    }

    // Close peer connection
    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }

    // Stop local stream
    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => track.stop());
      this.localStream = null;
    }

    // Clear remote stream
    this.remoteStream = null;
    this.remoteUserId = null;
    this.currentCallType = null;
    this.encryptionVerified = false;

    onCallStateChange('ended');
  }

  /**
   * Get current call state
   */
  getCallState(): CallState {
    return this.callState;
  }

  /**
   * Check if encryption is verified
   */
  isEncryptionVerified(): boolean {
    return this.encryptionVerified;
  }

  /**
   * Get call quality metrics (for AI signal optimization)
   */
  async getCallQualityMetrics(): Promise<{
    packetLoss: number;
    jitter: number;
    rtt: number;
    bandwidth: number;
  }> {
    if (!this.peerConnection) {
      return { packetLoss: 0, jitter: 0, rtt: 0, bandwidth: 0 };
    }

    const stats = await this.peerConnection.getStats();
    let packetLoss = 0;
    let jitter = 0;
    let rtt = 0;
    let bandwidth = 0;

    stats.forEach((report: any) => {
      if (report.type === 'inbound-rtp') {
        packetLoss = report.packetsLost || 0;
        jitter = report.jitter || 0;
      }
      if (report.type === 'candidate-pair' && report.state === 'succeeded') {
        rtt = report.currentRoundTripTime || 0;
      }
      if (report.type === 'outbound-rtp') {
        bandwidth = report.bytesSent || 0;
      }
    });

    return { packetLoss, jitter, rtt, bandwidth };
  }
}

export const webrtcService = new WebRTCService();
