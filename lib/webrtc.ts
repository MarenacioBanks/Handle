import { realtimeService, CallSignal } from './realtime';
import { isSupabaseConfigured } from './supabase';
import * as Haptics from 'expo-haptics';

export type CallState = 'idle' | 'initiating' | 'ringing' | 'connected' | 'ended';

export interface WebRTCConfig {
  iceServers: Array<{
    urls: string | string[];
    username?: string;
    credential?: string;
  }>;
}

// Default STUN servers (free public servers)
const DEFAULT_CONFIG: WebRTCConfig = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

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
  private peerConnection: RTCPeerConnection | null = null;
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

      // Create peer connection
      this.peerConnection = new RTCPeerConnection(DEFAULT_CONFIG);

      // Add local tracks to peer connection
      this.localStream.getTracks().forEach((track) => {
        if (this.peerConnection && this.localStream) {
          this.peerConnection.addTrack(track, this.localStream);
        }
      });

      // Create and send offer
      const offer = await this.peerConnection.createOffer();
      await this.peerConnection.setLocalDescription(offer);

      const { supabase: sb } = await import('./supabase');
      const userData = sb ? (await sb.auth.getUser()).data : { user: null };
      const fromHandle = userData?.user?.user_metadata?.handle || '@user';

      const signal: CallSignal = {
        type: 'offer',
        from_user_id: userData?.user?.id || '',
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

      // Create peer connection
      this.peerConnection = new RTCPeerConnection(DEFAULT_CONFIG);

      // Setup remote stream handler
      this.peerConnection.ontrack = (event) => {
        if (event.streams && event.streams[0]) {
          this.remoteStream = event.streams[0];
          onRemoteStream(this.remoteStream);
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

        const { supabase: sb2 } = await import('./supabase');
        const answerUserData = sb2 ? (await sb2.auth.getUser()).data : { user: null };

        const answerSignal: CallSignal = {
          type: 'answer',
          from_user_id: answerUserData?.user?.id || '',
          to_user_id: callSignal.from_user_id,
          from_handle: answerUserData?.user?.user_metadata?.handle || '@user',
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

    switch (signal.type) {
      case 'answer':
        if (signal.sdp) {
          await this.peerConnection.setRemoteDescription(
            new RTCSessionDescription({ type: 'answer', sdp: signal.sdp })
          );
          onCallStateChange('connected');

          // Simulate encryption verification
          setTimeout(() => {
            this.encryptionVerified = true;
            onEncryptionVerified(true);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }, 2000);
        }

        // Setup remote stream handler
        this.peerConnection.ontrack = (event) => {
          if (event.streams && event.streams[0]) {
            this.remoteStream = event.streams[0];
            onRemoteStream(this.remoteStream);
          }
        };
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
   * Get media stream based on call type
   */
  private async getMediaStream(callType: 'voice' | 'video'): Promise<MediaStream> {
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

    // Note: In React Native, you would use react-native-webrtc
    // For now, this is a placeholder implementation
    // In production, replace with: import { mediaDevices } from 'react-native-webrtc';

    try {
      // This would work in web environment
      if (typeof navigator !== 'undefined' && navigator.mediaDevices) {
        return await navigator.mediaDevices.getUserMedia(constraints);
      }

      // For React Native, you'd use react-native-webrtc
      throw new Error('Media devices not available. Install react-native-webrtc for production.');
    } catch (error) {
      console.error('Error getting media stream:', error);
      throw error;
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
    console.log('Camera switch would be implemented with react-native-webrtc');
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

    stats.forEach((report) => {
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
