/**
 * React Hook for SIP Client Integration
 * 
 * Provides easy-to-use React hooks for SIP/VOIP functionality
 * with automatic state management and lifecycle handling.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { 
  sipClient, 
  SIPConfig, 
  SIPRegistrationState, 
  SIPCallState,
  loadSIPCredentials,
  saveSIPCredentials,
} from '@/lib/sip-client';
import { Invitation } from 'sip.js';
import { useUser } from '@/hooks/useUser';
import { logger } from '@/lib/logger';

export interface UseSIPClientReturn {
  // Registration state
  registrationState: SIPRegistrationState;
  isRegistered: boolean;
  
  // Call state
  activeCallId: string | null;
  callState: SIPCallState;
  incomingCall: { callId: string; callerInfo: string } | null;
  
  // Media streams
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  
  // Actions
  initialize: (config: SIPConfig) => Promise<void>;
  makeCall: (targetUri: string, hasVideo?: boolean) => Promise<string>;
  answerCall: (hasVideo?: boolean) => Promise<void>;
  rejectCall: () => Promise<void>;
  hangup: () => Promise<void>;
  hold: () => Promise<void>;
  unhold: () => Promise<void>;
  toggleMute: (muted: boolean) => Promise<void>;
  toggleVideo: (enabled: boolean) => Promise<void>;
  disconnect: () => Promise<void>;
  
  // State
  isMuted: boolean;
  isVideoEnabled: boolean;
  isOnHold: boolean;
  
  // Error handling
  error: string | null;
}

/**
 * Main hook for SIP client functionality
 */
export function useSIPClient(): UseSIPClientReturn {
  const { user } = useUser();
  const [registrationState, setRegistrationState] = useState<SIPRegistrationState>('unregistered');
  const [activeCallId, setActiveCallId] = useState<string | null>(null);
  const [callState, setCallState] = useState<SIPCallState>('idle');
  const [incomingCall, setIncomingCall] = useState<{ callId: string; callerInfo: string } | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(false);
  const [isOnHold, setIsOnHold] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const incomingCallIdRef = useRef<string | null>(null);

  // Initialize SIP client
  const initialize = useCallback(async (config: SIPConfig) => {
    try {
      setError(null);
      
      // Best-effort: set current user for call logging
      // (SIP may be used without Supabase configured)
      // Caller passes user id via initialize config usage in app layer as needed.
      await sipClient.initialize(config, {
        onRegistrationStateChange: (state) => {
          setRegistrationState(state);
        },
        onIncomingCall: (invitation: Invitation, callerInfo: string) => {
          const callId = `incoming-${Date.now()}`;
          incomingCallIdRef.current = callId;
          setIncomingCall({ callId, callerInfo });
        },
        onCallStateChange: (callId, state) => {
          setCallState(state);
          
          if (state === 'active') {
            setActiveCallId(callId);
            setIncomingCall(null);
          } else if (state === 'ended') {
            setActiveCallId(null);
            setCallState('idle');
            setIsOnHold(false);
          } else if (state === 'holding') {
            setIsOnHold(true);
          }
        },
        onRemoteStream: (callId, stream) => {
          setRemoteStream(stream);
        },
        onCallEnded: (callId, reason) => {
          setActiveCallId(null);
          setCallState('idle');
          setLocalStream(null);
          setRemoteStream(null);
          setIsMuted(false);
          setIsVideoEnabled(false);
          setIsOnHold(false);
          setIncomingCall(null);
        },
      });

      // Save credentials for auto-reconnect
      await saveSIPCredentials(config);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to initialize SIP client';
      setError(errorMessage);
      throw err;
    }
  }, []);

  // Make outgoing call
  const makeCall = useCallback(async (targetUri: string, hasVideo: boolean = false) => {
    try {
      setError(null);
      setIsVideoEnabled(hasVideo);
      
      const callId = await sipClient.makeCall(targetUri, hasVideo);
      setActiveCallId(callId);
      
      // Get local stream
      const stream = sipClient.getLocalStream(callId);
      if (stream) {
        setLocalStream(stream);
      }
      
      return callId;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to make call';
      setError(errorMessage);
      throw err;
    }
  }, []);

  // Answer incoming call
  const answerCall = useCallback(async (hasVideo: boolean = false) => {
    if (!incomingCall) {
      throw new Error('No incoming call to answer');
    }

    try {
      setError(null);
      setIsVideoEnabled(hasVideo);
      
      // Find the actual call ID from active sessions
      const sessions = sipClient.getActiveSessions();
      let actualCallId: string | null = null;
      
      for (const [callId, session] of sessions) {
        if (session.isIncoming) {
          actualCallId = callId;
          break;
        }
      }
      
      if (!actualCallId) {
        throw new Error('Incoming call session not found');
      }
      
      await sipClient.answerCall(actualCallId, hasVideo);
      setActiveCallId(actualCallId);
      
      // Get local stream
      const stream = sipClient.getLocalStream(actualCallId);
      if (stream) {
        setLocalStream(stream);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to answer call';
      setError(errorMessage);
      throw err;
    }
  }, [incomingCall]);

  // Reject incoming call
  const rejectCall = useCallback(async () => {
    if (!incomingCall) {
      throw new Error('No incoming call to reject');
    }

    try {
      setError(null);
      
      // Find the actual call ID from active sessions
      const sessions = sipClient.getActiveSessions();
      let actualCallId: string | null = null;
      
      for (const [callId, session] of sessions) {
        if (session.isIncoming) {
          actualCallId = callId;
          break;
        }
      }
      
      if (actualCallId) {
        await sipClient.rejectCall(actualCallId);
      }
      
      setIncomingCall(null);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to reject call';
      setError(errorMessage);
      throw err;
    }
  }, [incomingCall]);

  // Hangup active call
  const hangup = useCallback(async () => {
    if (!activeCallId) {
      throw new Error('No active call to hang up');
    }

    try {
      setError(null);
      await sipClient.hangup(activeCallId);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to hang up';
      setError(errorMessage);
      throw err;
    }
  }, [activeCallId]);

  // Hold call
  const hold = useCallback(async () => {
    if (!activeCallId) {
      throw new Error('No active call to hold');
    }

    try {
      setError(null);
      await sipClient.hold(activeCallId);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to hold call';
      setError(errorMessage);
      throw err;
    }
  }, [activeCallId]);

  // Unhold call
  const unhold = useCallback(async () => {
    if (!activeCallId) {
      throw new Error('No active call to unhold');
    }

    try {
      setError(null);
      await sipClient.unhold(activeCallId);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to unhold call';
      setError(errorMessage);
      throw err;
    }
  }, [activeCallId]);

  // Toggle mute
  const toggleMute = useCallback(async (muted: boolean) => {
    if (!activeCallId) {
      throw new Error('No active call');
    }

    try {
      setError(null);
      await sipClient.toggleMute(activeCallId, muted);
      setIsMuted(muted);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to toggle mute';
      setError(errorMessage);
      throw err;
    }
  }, [activeCallId]);

  // Toggle video
  const toggleVideo = useCallback(async (enabled: boolean) => {
    if (!activeCallId) {
      throw new Error('No active call');
    }

    try {
      setError(null);
      await sipClient.toggleVideo(activeCallId, enabled);
      setIsVideoEnabled(enabled);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to toggle video';
      setError(errorMessage);
      throw err;
    }
  }, [activeCallId]);

  // Disconnect
  const disconnect = useCallback(async () => {
    try {
      setError(null);
      await sipClient.disconnect();
      setRegistrationState('unregistered');
      setActiveCallId(null);
      setCallState('idle');
      setIncomingCall(null);
      setLocalStream(null);
      setRemoteStream(null);
      setIsMuted(false);
      setIsVideoEnabled(false);
      setIsOnHold(false);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to disconnect';
      setError(errorMessage);
      throw err;
    }
  }, []);

  // Keep SIP client aware of current Handle user id (for SIP call logging)
  useEffect(() => {
    sipClient.setCurrentUserId(user?.id ?? null);
  }, [user?.id]);

  // Auto-initialize from saved credentials
  useEffect(() => {
    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const scheduleReconnect = (reason: string) => {
      if (cancelled) return;
      if (reconnectTimer) return;

      // Exponential backoff w/ cap
      const delayMs = Math.min(30_000, 1_000 * Math.pow(2, attempt));
      attempt += 1;

      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        autoInit(`backoff:${reason}`);
      }, delayMs);

      logger.debug(`[useSIPClient] Reconnect scheduled in ${delayMs}ms (${reason})`);
    };

    const autoInit = async (reason: string) => {
      const savedConfig = await loadSIPCredentials();
      if (!savedConfig) return;

      // Avoid re-initializing while already registered
      const currentState = sipClient.getRegistrationState();
      if (currentState === 'registered' || currentState === 'registering') {
        attempt = 0;
        return;
      }

      try {
        logger.info(`[useSIPClient] Auto-initializing SIP client (${reason})`);
        await initialize(savedConfig);
        attempt = 0;
      } catch (err) {
        if (!cancelled) {
          console.error('[useSIPClient] Auto-initialization failed:', err);
          scheduleReconnect(reason);
        }
      }
    };

    // Initial attempt
    autoInit('startup');

    // Reconnect on app foreground
    const appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        autoInit('foreground');
      }
    });

    // Reconnect on connectivity changes
    const netInfoUnsub = NetInfo.addEventListener((state) => {
      const reachable = Boolean(state.isConnected && state.isInternetReachable !== false);
      if (reachable) {
        autoInit('netinfo');
      }
    });

    // Cleanup on unmount
    return () => {
      cancelled = true;
      appStateSub.remove();
      netInfoUnsub();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      sipClient.disconnect().catch(console.error);
    };
  }, [initialize]);

  return {
    registrationState,
    isRegistered: registrationState === 'registered',
    activeCallId,
    callState,
    incomingCall,
    localStream,
    remoteStream,
    initialize,
    makeCall,
    answerCall,
    rejectCall,
    hangup,
    hold,
    unhold,
    toggleMute,
    toggleVideo,
    disconnect,
    isMuted,
    isVideoEnabled,
    isOnHold: isOnHold,
    error,
  };
}

/**
 * Hook for SIP registration status
 */
export function useSIPRegistration() {
  const [registrationState, setRegistrationState] = useState<SIPRegistrationState>(
    sipClient.getRegistrationState()
  );

  useEffect(() => {
    // Poll registration state (could be improved with event emitter)
    const interval = setInterval(() => {
      setRegistrationState(sipClient.getRegistrationState());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  return {
    registrationState,
    isRegistered: registrationState === 'registered',
  };
}
