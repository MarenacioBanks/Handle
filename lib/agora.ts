import { Platform } from 'react-native';

export type AgoraCallType = 'voice' | 'video';
export type AgoraCallState = 'idle' | 'joining' | 'joined' | 'ended' | 'error';

export type RemoteUser = {
  uid: string;
  hasAudio: boolean;
  hasVideo: boolean;
};

export type AgoraInitOptions = {
  appId: string;
  token?: string | null;
  channel: string;
  uid: string; // string UID (we'll map to Agora string UID)
  callType: AgoraCallType;
};

type AgoraSDK = typeof import('agora-rtc-sdk-ng');

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Web-only Agora RTC implementation using `agora-rtc-sdk-ng`.
 *
 * - In native Expo builds, `agora-rtc-sdk-ng` does not work. This service will no-op.
 * - The app will fall back to the existing SIP/WebRTC implementations.
 */
class AgoraService {
  private sdk: AgoraSDK | null = null;
  private client: any | null = null;
  private localAudioTrack: any | null = null;
  private localVideoTrack: any | null = null;

  private state: AgoraCallState = 'idle';
  private remoteUsers: Map<string, RemoteUser> = new Map();

  private onStateChange: ((state: AgoraCallState) => void) | null = null;
  private onRemoteUsersChange: ((users: RemoteUser[]) => void) | null = null;
  private onError: ((err: Error) => void) | null = null;

  isSupported(): boolean {
    // `agora-rtc-sdk-ng` is a browser WebRTC SDK.
    return Platform.OS === 'web';
  }

  isConfigured(): boolean {
    return isNonEmptyString(process.env.EXPO_PUBLIC_AGORA_APP_ID);
  }

  getAppId(): string | null {
    const appId = process.env.EXPO_PUBLIC_AGORA_APP_ID;
    return isNonEmptyString(appId) ? appId : null;
  }

  /**
   * Initialize Agora SDK + create a client.
   */
  async initialize(
    callbacks: {
      onStateChange?: (state: AgoraCallState) => void;
      onRemoteUsersChange?: (users: RemoteUser[]) => void;
      onError?: (err: Error) => void;
    } = {}
  ) {
    this.onStateChange = callbacks.onStateChange ?? null;
    this.onRemoteUsersChange = callbacks.onRemoteUsersChange ?? null;
    this.onError = callbacks.onError ?? null;

    if (!this.isSupported()) {
      // Native: no-op
      return;
    }

    try {
      this.sdk = await import('agora-rtc-sdk-ng');
      this.client = this.sdk.default.createClient({ mode: 'rtc', codec: 'vp8' });

      this.client.on('user-published', async (user: any, mediaType: 'audio' | 'video') => {
        try {
          await this.client.subscribe(user, mediaType);
          const uid = String(user.uid);

          const existing = this.remoteUsers.get(uid) ?? { uid, hasAudio: false, hasVideo: false };
          if (mediaType === 'audio') {
            existing.hasAudio = true;
            // Auto-play audio.
            if (user.audioTrack) user.audioTrack.play();
          }
          if (mediaType === 'video') {
            existing.hasVideo = true;
          }
          this.remoteUsers.set(uid, existing);
          this.emitRemoteUsers();
        } catch (e) {
          this.emitError(e);
        }
      });

      this.client.on('user-unpublished', (user: any, mediaType: 'audio' | 'video') => {
        const uid = String(user.uid);
        const existing = this.remoteUsers.get(uid);
        if (!existing) return;
        if (mediaType === 'audio') existing.hasAudio = false;
        if (mediaType === 'video') existing.hasVideo = false;
        this.remoteUsers.set(uid, existing);
        this.emitRemoteUsers();
      });

      this.client.on('user-left', (user: any) => {
        const uid = String(user.uid);
        this.remoteUsers.delete(uid);
        this.emitRemoteUsers();
      });
    } catch (e) {
      this.emitError(e);
      this.setState('error');
    }
  }

  private setState(state: AgoraCallState) {
    this.state = state;
    this.onStateChange?.(state);
  }

  private emitRemoteUsers() {
    this.onRemoteUsersChange?.([...this.remoteUsers.values()]);
  }

  private emitError(e: unknown) {
    const err = e instanceof Error ? e : new Error(typeof e === 'string' ? e : 'Unknown Agora error');
    console.error('[Agora] Error:', err);
    this.onError?.(err);
  }

  /**
   * Join and publish local tracks.
   */
  async join(opts: AgoraInitOptions) {
    if (!this.isSupported()) throw new Error('Agora web SDK not supported on this platform');
    if (!this.client || !this.sdk) throw new Error('Agora not initialized');

    this.setState('joining');

    const appId = opts.appId;
    const token = opts.token ?? null;

    // Agora supports string UID on web.
    await this.client.join(appId, opts.channel, token, opts.uid);

    // Create local tracks
    if (opts.callType === 'video') {
      const [audioTrack, videoTrack] = await this.sdk.default.createMicrophoneAndCameraTracks();
      this.localAudioTrack = audioTrack;
      this.localVideoTrack = videoTrack;
      await this.client.publish([audioTrack, videoTrack]);
    } else {
      const audioTrack = await this.sdk.default.createMicrophoneAudioTrack();
      this.localAudioTrack = audioTrack;
      this.localVideoTrack = null;
      await this.client.publish([audioTrack]);
    }

    this.setState('joined');
  }

  /**
   * For web rendering, the caller can provide DOM element ids.
   */
  playLocalVideo(element: string | HTMLElement) {
    if (!this.localVideoTrack) return;
    this.localVideoTrack.play(element);
  }

  playRemoteVideo(uid: string, element: string | HTMLElement) {
    if (!this.client) return;
    const user = this.client.remoteUsers?.find((u: any) => String(u.uid) === String(uid));
    if (!user?.videoTrack) return;
    user.videoTrack.play(element);
  }

  async setMuted(muted: boolean) {
    if (!this.localAudioTrack) return;
    await this.localAudioTrack.setEnabled(!muted);
  }

  async setVideoEnabled(enabled: boolean) {
    if (!this.localVideoTrack) return;
    await this.localVideoTrack.setEnabled(enabled);
  }

  async leave() {
    try {
      if (this.localAudioTrack) {
        this.localAudioTrack.stop();
        this.localAudioTrack.close();
      }
      if (this.localVideoTrack) {
        this.localVideoTrack.stop();
        this.localVideoTrack.close();
      }
      this.localAudioTrack = null;
      this.localVideoTrack = null;

      if (this.client) {
        await this.client.leave();
      }

      this.remoteUsers.clear();
      this.emitRemoteUsers();
      this.setState('ended');
    } catch (e) {
      this.emitError(e);
      this.setState('error');
    }
  }
}

export const agoraService = new AgoraService();

/**
 * Deterministic channel name for a 1:1 call.
 * Keep it stable across both devices.
 */
export function buildAgoraChannelForUsers(userA: string, userB: string, callType: AgoraCallType) {
  const [x, y] = [userA, userB].sort();
  return `handle_${callType}_${x}_${y}`;
}
