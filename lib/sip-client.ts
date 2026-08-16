/**
 * SIP Client Service for Handle
 * 
 * Integrates SIP.js with Asterisk backend for VOIP calls.
 * Uses existing WebRTC infrastructure for media handling.
 * 
 * Architecture:
 * - SIP.js handles signaling (registration, invites, BYE, etc.)
 * - WebRTC native APIs handle media streams (audio/video)
 * - Asterisk server manages SIP infrastructure
 */

import { 
  UserAgent, 
  Inviter, 
  Invitation,
  Session,
  SessionState,
  Registerer,
  RegistererState,
  UserAgentOptions,
  Web,
  InviterOptions,
  SessionDescriptionHandler,
  SessionDescriptionHandlerOptions
} from 'sip.js';

import { realtimeService } from './realtime';
import { sipCallLogger } from './sip-call-logger';
import { callLogger } from './call-logger';
import { validateSIPConfig } from './sip-validate';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from './logger';
import * as SecureStore from 'expo-secure-store';

// ============================================================================
// Types and Interfaces
// ============================================================================

export interface SIPConfig {
  websocketUrl: string;
  domain: string;
  username: string;
  password: string;
  displayName?: string;
  stunServers?: string[];
  turnServers?: {
    urls: string;
    username: string;
    credential: string;
  }[];
}

export interface SIPCallSession {
  session: Session;
  remoteIdentity: string;
  isIncoming: boolean;
  hasVideo: boolean;
  localStream?: MediaStream;
  remoteStream?: MediaStream;
}

export type SIPRegistrationState = 'unregistered' | 'registering' | 'registered' | 'failed';
export type SIPCallState = 'idle' | 'calling' | 'ringing' | 'active' | 'holding' | 'ended';

export interface SIPClientCallbacks {
  onRegistrationStateChange?: (state: SIPRegistrationState) => void;
  onIncomingCall?: (invitation: Invitation, callerInfo: string) => void;
  onCallStateChange?: (callId: string, state: SIPCallState) => void;
  onRemoteStream?: (callId: string, stream: MediaStream) => void;
  onCallEnded?: (callId: string, reason?: string) => void;
}

// ============================================================================
// SIP Client Class
// ============================================================================

class SIPClient {
  private userAgent: UserAgent | null = null;
  private registerer: Registerer | null = null;
  private activeSessions: Map<string, SIPCallSession> = new Map();
  private config: SIPConfig | null = null;
  private callbacks: SIPClientCallbacks = {};
  private registrationState: SIPRegistrationState = 'unregistered';

  // Call logging
  private currentUserId: string | null = null;
  private callRecordIds: Map<string, string> = new Map();
  private callStartedAt: Map<string, number> = new Map();
  private callConnectedAt: Map<string, number> = new Map();

  /**
   * Sets the Handle user id for call logging.
   * Safe to call any time.
   */
  setCurrentUserId(userId: string | null): void {
    this.currentUserId = userId;
  }

  /**
   * Initialize the SIP client with configuration
   */
  async initialize(config: SIPConfig, callbacks?: SIPClientCallbacks): Promise<void> {
    validateSIPConfig(config, { nodeEnv: process.env.NODE_ENV });

    this.config = config;
    this.callbacks = callbacks || {};

    const uri = `sip:${config.username}@${config.domain}`;
    const transportOptions = {
      server: config.websocketUrl,
      // Connection timeout and keep-alive settings
      connectionTimeout: 10,
      keepAliveInterval: 30,
    };

    // Build ICE servers for WebRTC
    const iceServers: RTCIceServer[] = [];
    
    if (config.stunServers) {
      config.stunServers.forEach(stun => {
        iceServers.push({ urls: stun });
      });
    }

    if (config.turnServers) {
      iceServers.push(...config.turnServers);
    }

    // Default STUN server if none provided
    if (iceServers.length === 0) {
      iceServers.push({ urls: 'stun:stun.l.google.com:19302' });
    }

    // User Agent configuration
    const userAgentOptions: UserAgentOptions = {
      uri: UserAgent.makeURI(uri)!,
      transportOptions,
      authorizationUsername: config.username,
      authorizationPassword: config.password,
      displayName: config.displayName || config.username,
      sessionDescriptionHandlerFactoryOptions: {
        peerConnectionConfiguration: {
          iceServers,
          bundlePolicy: 'max-bundle',
          rtcpMuxPolicy: 'require',
        },
      },
      logLevel: 'warn',
      delegate: {
        onInvite: (invitation: Invitation) => {
          this.handleIncomingCall(invitation);
        },
      },
    };

    try {
      this.userAgent = new UserAgent(userAgentOptions);
      
      // Set up user agent event handlers
      this.userAgent.stateChange.addListener((state) => {
        logger.debug(`[SIP] UserAgent state: ${state}`);
      });

      await this.userAgent.start();
      logger.info('[SIP] UserAgent started successfully');

      // Create and start registerer
      await this.register();
    } catch (error) {
      console.error('[SIP] Failed to initialize UserAgent:', error);
      this.updateRegistrationState('failed');
      throw error;
    }
  }

  /**
   * Register with the SIP server (Asterisk)
   */
  async register(): Promise<void> {
    if (!this.userAgent) {
      throw new Error('UserAgent not initialized');
    }

    this.updateRegistrationState('registering');

    this.registerer = new Registerer(this.userAgent, {
      expires: 300, // Registration expires in 5 minutes
    });

    // Set up registerer state change listener
    this.registerer.stateChange.addListener((state: RegistererState) => {
      logger.debug(`[SIP] Registration state: ${state}`);
      
      switch (state) {
        case RegistererState.Registered:
          this.updateRegistrationState('registered');
          break;
        case RegistererState.Unregistered:
          this.updateRegistrationState('unregistered');
          break;
        case RegistererState.Terminated:
          this.updateRegistrationState('failed');
          break;
      }
    });

    try {
      await this.registerer.register();
      logger.debug('[SIP] Registration request sent');
    } catch (error) {
      console.error('[SIP] Registration failed:', error);
      this.updateRegistrationState('failed');
      throw error;
    }
  }

  /**
   * Unregister from the SIP server
   */
  async unregister(): Promise<void> {
    if (this.registerer) {
      try {
        await this.registerer.unregister();
        logger.info('[SIP] Unregistered successfully');
      } catch (error) {
        console.error('[SIP] Unregister failed:', error);
      }
    }
  }

  /**
   * Make an outgoing call
   */
  async makeCall(
    targetUri: string, 
    hasVideo: boolean = false,
    handleId?: string
  ): Promise<string> {
    if (!this.userAgent) {
      throw new Error('UserAgent not initialized');
    }

    if (this.registrationState !== 'registered') {
      throw new Error('Not registered with SIP server');
    }

    // Format the target URI
    const target = UserAgent.makeURI(`sip:${targetUri}@${this.config!.domain}`);
    if (!target) {
      throw new Error('Invalid target URI');
    }

    // Session description handler options
    const sessionDescriptionHandlerOptions: SessionDescriptionHandlerOptions = {
      constraints: {
        audio: true,
        video: hasVideo,
      },
    };

    // Inviter options
    const inviterOptions: InviterOptions = {
      sessionDescriptionHandlerOptions,
    };

    const inviter = new Inviter(this.userAgent, target, inviterOptions);
    const callId = this.generateCallId();

    // Store session info
    const callSession: SIPCallSession = {
      session: inviter,
      remoteIdentity: targetUri,
      isIncoming: false,
      hasVideo,
    };
    this.activeSessions.set(callId, callSession);

    // Set up session state handlers
    this.setupSessionHandlers(inviter, callId);

    // Create call record best-effort (SIP-specific table)
    this.callStartedAt.set(callId, Date.now());
    sipCallLogger
      .create({
        userId: this.currentUserId,
        direction: 'outbound',
        remoteUri: targetUri,
        callType: hasVideo ? 'video' : 'voice',
        status: 'initiating',
      })
      .then((recordId) => {
        if (recordId) this.callRecordIds.set(callId, recordId);
      })
      .catch(() => undefined);

    // Also write to the unified `calls` table so the call appears in the
    // combined call history and triggers Realtime events for the callee.
    if (this.currentUserId && handleId) {
      callLogger
        .create({
          callerId: this.currentUserId,
          calleeId: handleId,
          callType: hasVideo ? 'video' : 'voice',
          status: 'ringing',
        })
        .catch(() => undefined);
    }

    try {
      // Send INVITE
      await inviter.invite();
      logger.info(`[SIP] Call initiated to ${targetUri}`);
      this.updateCallState(callId, 'calling');
      
      return callId;
    } catch (error) {
      // Mark failure
      const endedAt = new Date().toISOString();
      sipCallLogger.update(this.callRecordIds.get(callId) ?? null, {
        status: 'failed',
        endedAt,
        failureReason: error instanceof Error ? error.message : 'invite_failed',
      });
      console.error('[SIP] Failed to send INVITE:', error);
      this.activeSessions.delete(callId);
      this.callRecordIds.delete(callId);
      this.callStartedAt.delete(callId);
      this.callConnectedAt.delete(callId);
      throw error;
    }
  }

  /**
   * Answer an incoming call
   */
  async answerCall(callId: string, hasVideo: boolean = false): Promise<void> {
    const callSession = this.activeSessions.get(callId);
    if (!callSession || !callSession.isIncoming) {
      throw new Error('Invalid call ID or not an incoming call');
    }

    const invitation = callSession.session as Invitation;

    const sessionDescriptionHandlerOptions: SessionDescriptionHandlerOptions = {
      constraints: {
        audio: true,
        video: hasVideo,
      },
    };

    try {
      await invitation.accept({ sessionDescriptionHandlerOptions });
      logger.info(`[SIP] Call ${callId} answered`);
      this.updateCallState(callId, 'active');
    } catch (error) {
      console.error(`[SIP] Failed to answer call ${callId}:`, error);
      throw error;
    }
  }

  /**
   * Reject an incoming call
   */
  async rejectCall(callId: string): Promise<void> {
    const callSession = this.activeSessions.get(callId);
    if (!callSession || !callSession.isIncoming) {
      throw new Error('Invalid call ID or not an incoming call');
    }

    const invitation = callSession.session as Invitation;

    try {
      await invitation.reject();
      logger.info(`[SIP] Call ${callId} rejected`);
      this.activeSessions.delete(callId);
      this.callbacks.onCallEnded?.(callId, 'rejected');
    } catch (error) {
      console.error(`[SIP] Failed to reject call ${callId}:`, error);
      throw error;
    }
  }

  /**
   * Hang up an active call
   */
  async hangup(callId: string): Promise<void> {
    const callSession = this.activeSessions.get(callId);
    if (!callSession) {
      throw new Error('Invalid call ID');
    }

    try {
      await callSession.session.bye();
      logger.info(`[SIP] Call ${callId} ended`);
      this.cleanupSession(callId);
    } catch (error) {
      console.error(`[SIP] Failed to hangup call ${callId}:`, error);
      throw error;
    }
  }

  /**
   * Hold a call
   */
  async hold(callId: string): Promise<void> {
    const callSession = this.activeSessions.get(callId);
    if (!callSession) {
      throw new Error('Invalid call ID');
    }

    const sessionDescriptionHandler = callSession.session.sessionDescriptionHandler;
    if (sessionDescriptionHandler && 'hold' in sessionDescriptionHandler) {
      try {
        await (sessionDescriptionHandler as any).hold();
        this.updateCallState(callId, 'holding');
        logger.debug(`[SIP] Call ${callId} on hold`);
      } catch (error) {
        console.error(`[SIP] Failed to hold call ${callId}:`, error);
        throw error;
      }
    }
  }

  /**
   * Resume a held call
   */
  async unhold(callId: string): Promise<void> {
    const callSession = this.activeSessions.get(callId);
    if (!callSession) {
      throw new Error('Invalid call ID');
    }

    const sessionDescriptionHandler = callSession.session.sessionDescriptionHandler;
    if (sessionDescriptionHandler && 'unhold' in sessionDescriptionHandler) {
      try {
        await (sessionDescriptionHandler as any).unhold();
        this.updateCallState(callId, 'active');
        logger.debug(`[SIP] Call ${callId} resumed`);
      } catch (error) {
        console.error(`[SIP] Failed to unhold call ${callId}:`, error);
        throw error;
      }
    }
  }

  /**
   * Toggle mute on a call
   */
  async toggleMute(callId: string, muted: boolean): Promise<void> {
    const callSession = this.activeSessions.get(callId);
    if (!callSession || !callSession.localStream) {
      throw new Error('Invalid call ID or no local stream');
    }

    callSession.localStream.getAudioTracks().forEach(track => {
      track.enabled = !muted;
    });

    logger.debug(`[SIP] Call ${callId} audio ${muted ? 'muted' : 'unmuted'}`);
  }

  /**
   * Toggle video on a call
   */
  async toggleVideo(callId: string, enabled: boolean): Promise<void> {
    const callSession = this.activeSessions.get(callId);
    if (!callSession || !callSession.localStream) {
      throw new Error('Invalid call ID or no local stream');
    }

    callSession.localStream.getVideoTracks().forEach(track => {
      track.enabled = enabled;
    });

    logger.debug(`[SIP] Call ${callId} video ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Get local media stream for a call
   */
  getLocalStream(callId: string): MediaStream | null {
    return this.activeSessions.get(callId)?.localStream || null;
  }

  /**
   * Get remote media stream for a call
   */
  getRemoteStream(callId: string): MediaStream | null {
    return this.activeSessions.get(callId)?.remoteStream || null;
  }

  /**
   * Get current registration state
   */
  getRegistrationState(): SIPRegistrationState {
    return this.registrationState;
  }

  /**
   * Get all active call sessions
   */
  getActiveSessions(): Map<string, SIPCallSession> {
    return this.activeSessions;
  }

  /**
   * Disconnect and cleanup
   */
  async disconnect(): Promise<void> {
    // End all active calls
    for (const [callId] of this.activeSessions) {
      try {
        await this.hangup(callId);
      } catch (error) {
        console.error(`[SIP] Error hanging up call ${callId}:`, error);
      }
    }

    // Unregister
    await this.unregister();

    // Stop user agent
    if (this.userAgent) {
      await this.userAgent.stop();
      this.userAgent = null;
    }

    this.registerer = null;
    this.activeSessions.clear();
    this.updateRegistrationState('unregistered');
    logger.info('[SIP] Client disconnected');
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  private handleIncomingCall(invitation: Invitation): void {
    const callId = this.generateCallId();
    const callerUri = invitation.remoteIdentity.uri.toString();
    const callerInfo = invitation.remoteIdentity.displayName || callerUri;

    logger.info(`[SIP] Incoming call from ${callerInfo}`);

    // Store the invitation session
    const callSession: SIPCallSession = {
      session: invitation,
      remoteIdentity: callerInfo,
      isIncoming: true,
      hasVideo: false, // Will be determined from SDP
    };
    this.activeSessions.set(callId, callSession);

    // Create call record best-effort (SIP-specific table)
    this.callStartedAt.set(callId, Date.now());
    sipCallLogger
      .create({
        userId: this.currentUserId,
        direction: 'inbound',
        remoteUri: callerUri,
        callType: 'voice',
        status: 'ringing',
      })
      .then((recordId) => {
        if (recordId) this.callRecordIds.set(callId, recordId);
      })
      .catch(() => undefined);

    // Note: for inbound SIP calls the unified `calls` record is created by
    // the caller side.  If the caller is also a Handle user, the record
    // already exists.  We skip creating a duplicate here.

    // Set up session handlers
    this.setupSessionHandlers(invitation, callId);

    // Notify the application
    this.callbacks.onIncomingCall?.(invitation, callerInfo);
    this.updateCallState(callId, 'ringing');
  }

  private setupSessionHandlers(session: Session, callId: string): void {
    // Session state change handler
    session.stateChange.addListener((state: SessionState) => {
      logger.debug(`[SIP] Session ${callId} state: ${state}`);

      switch (state) {
        case SessionState.Establishing:
          this.updateCallState(callId, 'calling');
          break;
        case SessionState.Established: {
          this.updateCallState(callId, 'active');
          this.callConnectedAt.set(callId, Date.now());
          sipCallLogger.update(this.callRecordIds.get(callId) ?? null, {
            status: 'active',
            connectedAt: new Date().toISOString(),
          });
          this.setupMediaStreams(session, callId);
          break;
        }
        case SessionState.Terminated: {
          this.updateCallState(callId, 'ended');

          const endedAt = Date.now();
          const startedAt = this.callStartedAt.get(callId);
          const connectedAt = this.callConnectedAt.get(callId);
          const durationSeconds =
            typeof connectedAt === 'number' ? Math.max(0, Math.round((endedAt - connectedAt) / 1000)) : null;

          // Infer missed vs ended
          const status = connectedAt ? 'ended' : 'missed';

          sipCallLogger.update(this.callRecordIds.get(callId) ?? null, {
            status,
            endedAt: new Date(endedAt).toISOString(),
            connectedAt: connectedAt ? new Date(connectedAt).toISOString() : undefined,
            durationSeconds,
          });

          this.cleanupSession(callId);
          break;
        }
      }
    });
  }

  private setupMediaStreams(session: Session, callId: string): void {
    const sessionDescriptionHandler = session.sessionDescriptionHandler;
    
    if (sessionDescriptionHandler) {
      const peerConnection = (sessionDescriptionHandler as any).peerConnection as RTCPeerConnection;

      if (peerConnection) {
        // Get local stream
        const localStream = new MediaStream();
        peerConnection.getSenders().forEach(sender => {
          if (sender.track) {
            localStream.addTrack(sender.track);
          }
        });

        // Get remote stream
        const remoteStream = new MediaStream();
        peerConnection.getReceivers().forEach(receiver => {
          if (receiver.track) {
            remoteStream.addTrack(receiver.track);
          }
        });

        // Update session
        const callSession = this.activeSessions.get(callId);
        if (callSession) {
          callSession.localStream = localStream;
          callSession.remoteStream = remoteStream;
          
          // Notify about remote stream
          this.callbacks.onRemoteStream?.(callId, remoteStream);
        }

        logger.debug(`[SIP] Media streams set up for call ${callId}`);
      }
    }
  }

  private cleanupSession(callId: string): void {
    const callSession = this.activeSessions.get(callId);

    if (callSession) {
      // Stop all tracks
      callSession.localStream?.getTracks().forEach((track) => track.stop());
      callSession.remoteStream?.getTracks().forEach((track) => track.stop());

      this.activeSessions.delete(callId);
      this.callbacks.onCallEnded?.(callId);
    }

    // Always cleanup logging maps
    this.callRecordIds.delete(callId);
    this.callStartedAt.delete(callId);
    this.callConnectedAt.delete(callId);
  }

  private updateRegistrationState(state: SIPRegistrationState): void {
    this.registrationState = state;
    this.callbacks.onRegistrationStateChange?.(state);
  }

  private updateCallState(callId: string, state: SIPCallState): void {
    this.callbacks.onCallStateChange?.(callId, state);
  }

  private generateCallId(): string {
    return `sip-call-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

export const sipClient = new SIPClient();

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Persisted SIP config is split between:
 * - AsyncStorage: non-secret settings (ws url, domain, username, etc.)
 * - SecureStore: secret password (Keychain/Keystore)
 *
 * This keeps credentials out of plain-text storage.
 */
const SIP_CONFIG_KEY = 'sip_config_v2';
const SIP_PASSWORD_KEY = 'sip_password_v2';

type PersistedSIPConfig = Omit<SIPConfig, 'password'>;

async function canUseSecureStore(): Promise<boolean> {
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
}

/**
 * Load SIP credentials.
 *
 * Backward compatible:
 * - If legacy `sip_credentials` exists, we migrate it into v2 storage.
 */
export async function loadSIPCredentials(): Promise<SIPConfig | null> {
  try {
    // 1) New storage layout
    const rawConfig = await AsyncStorage.getItem(SIP_CONFIG_KEY);
    if (rawConfig) {
      const cfg: PersistedSIPConfig = JSON.parse(rawConfig);
      const password = (await SecureStore.getItemAsync(SIP_PASSWORD_KEY)) ?? '';
      if (!password) return null;
      return { ...cfg, password };
    }

    // 2) Legacy storage layout (v1) migration
    const legacy = await AsyncStorage.getItem('sip_credentials');
    if (legacy) {
      const legacyConfig: SIPConfig = JSON.parse(legacy);
      await saveSIPCredentials(legacyConfig);
      await AsyncStorage.removeItem('sip_credentials');
      return legacyConfig;
    }
  } catch (error) {
    console.error('[SIP] Failed to load credentials:', error);
  }
  return null;
}

/**
 * Save SIP credentials.
 */
export async function saveSIPCredentials(config: SIPConfig): Promise<void> {
  try {
    // Save non-secret fields
    const persisted: PersistedSIPConfig = {
      websocketUrl: config.websocketUrl,
      domain: config.domain,
      username: config.username,
      displayName: config.displayName,
      stunServers: config.stunServers,
      turnServers: config.turnServers,
    };

    await AsyncStorage.setItem(SIP_CONFIG_KEY, JSON.stringify(persisted));

    // Save password securely
    if (!(await canUseSecureStore())) {
      throw new Error('Secure storage is not available on this device');
    }

    await SecureStore.setItemAsync(SIP_PASSWORD_KEY, config.password, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch (error) {
    console.error('[SIP] Failed to save credentials:', error);
    throw error;
  }
}

/**
 * Clear SIP credentials.
 */
export async function clearSIPCredentials(): Promise<void> {
  try {
    await AsyncStorage.removeItem(SIP_CONFIG_KEY);
    await SecureStore.deleteItemAsync(SIP_PASSWORD_KEY);
    // Also clear legacy key just in case
    await AsyncStorage.removeItem('sip_credentials');
  } catch (error) {
    console.error('[SIP] Failed to clear credentials:', error);
  }
}
