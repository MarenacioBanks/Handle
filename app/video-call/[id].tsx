import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  ScrollView,
  Alert,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { safeBack } from '@/lib/routes';
import { useState, useRef, useEffect } from 'react';
import * as Haptics from 'expo-haptics';
import { useTextGeneration } from '@fastshot/ai';
import { webrtcService, CallState } from '@/lib/webrtc';
import { agoraService, buildAgoraChannelForUsers } from '@/lib/agora';
import { useUser } from '@/hooks/useUser';
import { useUserProfile } from '@/hooks/useUserProfile';
import { useSIPClient } from '@/hooks/useSIPClient';
import { sipWebRTCBridge } from '@/lib/sip-webrtc-bridge';
import { resolveHandleOrNull } from '@/lib/handle-resolver';
import { logger } from '@/lib/logger';
import { speechToTextService } from '@/lib/speech-to-text';
import { callRecorder } from '@/lib/call-recorder';
import { CallMediaView } from '@/components/CallMediaView';

// const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface TranscriptEntry {
  id: string;
  speaker: string;
  text: string;
  timestamp: Date;
}

export default function VideoCallScreen() {
  const insets = useSafeAreaInsets();
  const { id: otherUserIdRaw } = useLocalSearchParams<{ id: string }>();
  const otherUserIdParam = otherUserIdRaw ? decodeURIComponent(otherUserIdRaw) : otherUserIdRaw;

  const [otherUserId, setOtherUserId] = useState<string | null>(null);
  const [resolveError, setResolveError] = useState<string | null>(null);

  // Allow /video-call/@handle and resolve it to a user id.
  useEffect(() => {
    const run = async () => {
      setResolveError(null);

      if (!otherUserIdParam) {
        setOtherUserId(null);
        return;
      }

      if (sipWebRTCBridge.isSIPAddress(otherUserIdParam)) {
        setOtherUserId(otherUserIdParam);
        return;
      }

      if (otherUserIdParam.startsWith('@')) {
        const resolved = await resolveHandleOrNull(otherUserIdParam);
        if (!resolved) {
          setOtherUserId(null);
          setResolveError('Handle not found');
          return;
        }
        setOtherUserId(resolved.user.id);
        return;
      }

      setOtherUserId(otherUserIdParam);
    };

    run().catch((e) => console.warn('[VideoCall] resolve handle failed:', e));
  }, [otherUserIdParam]);
  const { user } = useUser();

  const { profile: otherUserProfile } = useUserProfile(otherUserId || '');
  
  // SIP Client Integration
  const {
    activeCallId: sipCallId,
    callState: sipCallState,
    localStream: sipLocalStream,
    remoteStream: sipRemoteStream,
    isMuted: sipIsMuted,
    isVideoEnabled: sipIsVideoEnabled,
    toggleMute: sipToggleMute,
    toggleVideo: sipToggleVideo,
    hangup: sipHangup,
    isRegistered: isSIPRegistered,
  } = useSIPClient();
  
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isFrontCamera, setIsFrontCamera] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [showTranscription, setShowTranscription] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [showControls, setShowControls] = useState(true);
  const [callState, setCallState] = useState<CallState>('idle');
  const [encryptionVerified, setEncryptionVerified] = useState(false);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [usingSIP, setUsingSIP] = useState(false);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);

  // --- Call quality metrics (polled every 3 s while connected) ---
  const [callQuality, setCallQuality] = useState<{
    packetLoss: number; jitter: number; rtt: number; bitrate: number;
    qualityLabel: 'Excellent' | 'Good' | 'Fair' | 'Poor';
  } | null>(null);
  const [showQualityPanel, setShowQualityPanel] = useState(false);

  useEffect(() => {
    if (callState !== 'connected') return;

    webrtcService.verifyEncryption().then((v) => {
      if (v) setEncryptionVerified(true);
    });

    const interval = setInterval(async () => {
      const metrics = await webrtcService.getCallQualityMetrics();
      setCallQuality(metrics);
    }, 3000);

    return () => clearInterval(interval);
  }, [callState]);

  // const fadeAnim = useRef(new Animated.Value(1)).current;
  const controlsAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const transcriptScrollRef = useRef<ScrollView>(null);

  useTextGeneration();

  // Initialize Call (SIP or Handle-to-Handle media)
  useEffect(() => {
    if (!user || !otherUserId) return;

    let cancelled = false;

    const initCall = async () => {
      // Answering an inbound WebRTC offer takes priority over placing a new call.
      const pendingOffer = webrtcService.getPendingOffer();
      if (pendingOffer && pendingOffer.from_user_id === otherUserId) {
        logger.info('[VideoCall] Answering incoming WebRTC call from:', otherUserId);
        setUsingSIP(false);

        const stream = await webrtcService.answerCall(
          pendingOffer,
          (stream) => {
            logger.debug('[VideoCall] Remote stream received:', stream);
            setRemoteStream(stream);
            remoteStreamRef.current = stream;
          },
          (state) => {
            setCallState(state);
            if (state === 'ended') {
              setTimeout(() => {
                safeBack();
              }, 1000);
            }
          }
        );
        webrtcService.clearPendingOffer();
        if (!cancelled) {
          setLocalStream(stream);
          localStreamRef.current = stream;
        }
        return;
      }

      // Determine if this is a SIP address or Handle user ID
      const isSIPAddress = sipWebRTCBridge.isSIPAddress(otherUserId);

      if (isSIPAddress && isSIPRegistered) {
        // Use SIP for SIP addresses if registered
        logger.info('[VideoCall] Using SIP transport for:', otherUserId);
        setUsingSIP(true);

        try {
          await sipWebRTCBridge.makeCall({
            transport: 'sip',
            targetUri: otherUserId,
            hasVideo: true,
            fallbackToWebRTC: true,
          });
        } catch (error) {
          console.error('[VideoCall] SIP call failed:', error);
        }
        return;
      }

      // Handle-to-handle: prefer Agora on web when configured; otherwise fall back to existing WebRTC placeholder.
      setUsingSIP(false);

      const appId = agoraService.getAppId();
      const canUseAgora = agoraService.isSupported() && Boolean(appId);

      if (canUseAgora && appId) {
        logger.info('[VideoCall] Using Agora transport for:', otherUserId);

        try {
          await agoraService.initialize({
            onStateChange: (s) => {
              if (s === 'joining') setCallState('initiating');
              if (s === 'joined') setCallState('connected');
              if (s === 'ended') setCallState('ended');
            },
            onError: (err) => console.error('[VideoCall] Agora error:', err),
          });

          const channel = buildAgoraChannelForUsers(user.id, otherUserId, 'video');
          await agoraService.join({
            appId,
            channel,
            uid: user.id,
            callType: 'video',
            token: null,
          });

          if (!cancelled) {
            // We can't expose MediaStream from Agora web SDK easily; keep placeholders.
            setLocalStream(null);
            setRemoteStream(null);
            setEncryptionVerified(true);
          }

          return;
        } catch (e) {
          console.warn('[VideoCall] Agora join failed, falling back to WebRTC:', e);
        }
      }

      // Fallback WebRTC (prototype)
      logger.info('[VideoCall] Using WebRTC transport for:', otherUserId);

      // Initialize WebRTC service
      await webrtcService.initialize(
        user.id,
        (stream) => {
          logger.debug('[VideoCall] Remote stream received:', stream);
          setRemoteStream(stream);
          remoteStreamRef.current = stream;
        },
        (state) => {
          setCallState(state);
          if (state === 'ended') {
            setTimeout(() => {
              safeBack();
            }, 1000);
          }
        },
        (verified) => {
          setEncryptionVerified(verified);
        }
      );

      // Start the video call
      const stream = await webrtcService.startCall(
        otherUserId,
        otherUserProfile?.handle || 'User',
        'video',
        setCallState
      );
      if (!cancelled) {
        setLocalStream(stream);
        localStreamRef.current = stream;
      }
    };

    initCall();

    return () => {
      cancelled = true;
      speechToTextService.stop();
      if (usingSIP && sipCallId) {
        sipHangup().catch(console.error);
      } else {
        // Best-effort leave Agora then end WebRTC.
        agoraService.leave().catch(() => undefined);
        webrtcService.endCall(setCallState);
      }
    };
    // Depend on otherUserProfile?.handle (not the whole object) — useUserProfile
    // starts null and swaps in a new object reference once its fetch resolves,
    // which would otherwise rerun this effect (tearing down an in-flight
    // startCall/answerCall) right as the call is being set up.
  }, [user, otherUserId, otherUserProfile?.handle, isSIPRegistered, sipCallId, sipHangup, usingSIP]);

  // Sync SIP state with local state
  useEffect(() => {
    if (usingSIP) {
      // Map SIP call state to our CallState
      if (sipCallState === 'active') {
        setCallState('connected');
      } else if (sipCallState === 'calling') {
        setCallState('initiating');
      } else if (sipCallState === 'ended') {
        setCallState('ended');
        safeBack();
      } else if (sipCallState === 'ringing') {
        setCallState('ringing');
      }

      // Update streams
      if (sipLocalStream) { setLocalStream(sipLocalStream); localStreamRef.current = sipLocalStream; }
      if (sipRemoteStream) { setRemoteStream(sipRemoteStream); remoteStreamRef.current = sipRemoteStream; }

      // Sync mute/video state
      setIsMuted(sipIsMuted);
      setIsVideoOff(!sipIsVideoEnabled);
    }
  }, [usingSIP, sipCallState, sipLocalStream, sipRemoteStream, sipIsMuted, sipIsVideoEnabled]);

  // Call duration timer - only run when connected
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    if (callState === 'connected') {
      timer = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [callState]);

  // Live transcription via real STT
  useEffect(() => {
    if (showTranscription && callState === 'connected') {
      const myHandle = user?.handle ?? 'Me';

      const started = speechToTextService.start(
        (segment) => {
          if (!segment.isFinal) return;
          const entry: TranscriptEntry = {
            id: `${Date.now()}-${Math.random()}`,
            speaker: myHandle,
            text: segment.text,
            timestamp: new Date(segment.timestamp),
          };
          setTranscript((prev) => [...prev, entry]);
          setTimeout(() => transcriptScrollRef.current?.scrollToEnd({ animated: true }), 100);
        },
        (err) => {
          logger.warn('[VideoCall] STT error:', err);
          if (!speechToTextService.isAvailable) {
            setTranscript([{
              id: '0',
              speaker: 'System',
              text: 'Live transcription not supported on this platform.',
              timestamp: new Date(),
            }]);
          }
        },
        { continuousMode: true }
      );

      if (!started) {
        setTranscript([{
          id: '0',
          speaker: 'System',
          text: 'Live transcription not supported on this platform.',
          timestamp: new Date(),
        }]);
      }
    } else {
      speechToTextService.stop();
    }
    return () => { speechToTextService.stop(); };
  }, [showTranscription, callState, user]);

  // Pulse animation for recording indicator
  useEffect(() => {
    if (showTranscription) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
        ])
      ).start();
    }
  }, [callState, pulseAnim, showTranscription]);

  // Auto-hide controls
  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout>;

    if (showControls) {
      Animated.timing(controlsAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();

      hideTimer = setTimeout(() => {
        Animated.timing(controlsAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }).start(() => setShowControls(false));
      }, 5000);
    }

    return () => clearTimeout(hideTimer);
  }, [controlsAnim, showControls]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const toggleMute = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    if (usingSIP) {
      await sipToggleMute(!sipIsMuted);
      return;
    }

    const newMuted = !isMuted;
    setIsMuted(newMuted);

    // Prefer Agora controls when supported (web)
    if (agoraService.isSupported() && agoraService.isConfigured()) {
      await agoraService.setMuted(newMuted);
      return;
    }

    webrtcService.toggleMute(newMuted);
  };

  const toggleVideo = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    if (usingSIP) {
      await sipToggleVideo(!sipIsVideoEnabled);
      return;
    }

    const newVideoOff = !isVideoOff;
    setIsVideoOff(newVideoOff);

    // Prefer Agora controls when supported (web)
    if (agoraService.isSupported() && agoraService.isConfigured()) {
      await agoraService.setVideoEnabled(!newVideoOff);
      return;
    }

    webrtcService.toggleVideo(!newVideoOff);
  };

  const flipCamera = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsFrontCamera(!isFrontCamera);
    webrtcService.switchCamera();
  };

  const toggleTranscription = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowTranscription(!showTranscription);
  };

  const toggleRecording = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (!callRecorder.isAvailable) {
      Alert.alert(
        'Recording not available',
        'Call recording relies on the browser MediaRecorder API and only works in Handle on the web. It isn’t available on iOS or Android yet.'
      );
      return;
    }

    if (isRecording) {
      setIsRecording(false);
    } else {
      const started = callRecorder.start(localStreamRef.current, remoteStreamRef.current);
      setIsRecording(started);
    }
  };

  const toggleScreenShare = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (isSharingScreen) {
      await webrtcService.stopScreenShare();
      setIsSharingScreen(false);
    } else {
      const stream = await webrtcService.startScreenShare(() => setIsSharingScreen(false));
      if (stream) setIsSharingScreen(true);
    }
  };

  const endCall = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    speechToTextService.stop();

    const transcriptText = speechToTextService.fullTranscript ||
      transcript.map(t => `${t.speaker}: ${t.text}`).join('\n');

    // Stop and save recording if active
    if (isRecording) {
      callRecorder.stopAndSave({
        callRecordId: null,
        userId: user?.id ?? 'unknown',
        transcript: transcriptText,
      }).catch((e) => logger.warn('[VideoCall] Recording save failed:', e));
    }

    // Stop screen share
    if (isSharingScreen) {
      await webrtcService.stopScreenShare();
    }

    // Navigate to call summary with transcript
    router.replace({
      pathname: '/call-summary',
      params: {
        duration: callDuration.toString(),
        callerName: otherUserProfile?.full_name || 'User',
        callerHandle: `@${otherUserProfile?.handle || 'user'}`,
        callType: 'video',
        transcript: transcriptText,
      },
    });

    // End the call (SIP or Handle-to-handle)
    if (usingSIP && sipCallId) {
      await sipHangup();
      return;
    }

    if (agoraService.isSupported() && agoraService.isConfigured()) {
      await agoraService.leave();
      setCallState('ended');
      return;
    }

    webrtcService.endCall(setCallState);
  };

  const handleScreenTap = () => {
    setShowControls(true);
  };

  if (resolveError) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <StatusBar style="light" />
        <View style={{ padding: Spacing.lg }}>
          <TouchableOpacity onPress={() => safeBack()} style={{ marginBottom: Spacing.lg }}>
            <Ionicons name="chevron-back" size={24} color={Colors.text} />
          </TouchableOpacity>
          <Text style={{ ...Typography.h2, color: Colors.text, marginBottom: Spacing.sm }}>
            Unable to start video call
          </Text>
          <Text style={{ ...Typography.body, color: Colors.textSecondary }}>
            {resolveError}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <TouchableOpacity
      style={styles.container}
      activeOpacity={1}
      onPress={handleScreenTap}
    >
      <StatusBar style="light" />

      {/* Main Video (Remote) */}
      <View style={styles.mainVideo}>
        {remoteStream ? (
          <CallMediaView stream={remoteStream} style={styles.videoPlaceholder} />
        ) : (
          <View style={styles.videoPlaceholder}>
            <View style={styles.remoteAvatarContainer}>
              <Ionicons name="person" size={120} color={Colors.primary} />
            </View>
          </View>
        )}

        {/* Top Bar - Glassmorphism */}
        <Animated.View
          style={[
            styles.topBarContainer,
            {
              paddingTop: insets.top + Spacing.sm,
              opacity: controlsAnim,
            },
          ]}
        >
          <BlurView intensity={60} tint="dark" style={styles.topBar}>
            <TouchableOpacity
              onPress={() => safeBack()}
              style={styles.iconButton}
            >
              <Ionicons name="chevron-back" size={24} color={Colors.text} />
            </TouchableOpacity>

            <View style={styles.callInfo}>
              <View style={styles.callerRow}>
                <View style={styles.callerAvatar}>
                  <Ionicons name="person" size={16} color={Colors.primary} />
                </View>
                <Text style={styles.callerName}>
                  {otherUserProfile?.full_name || (otherUserProfile?.handle ? `@${otherUserProfile.handle}` : otherUserId || 'Unknown')}
                </Text>
              </View>
              <Text style={styles.callDuration}>
                {callState === 'connected'
                  ? formatDuration(callDuration)
                  : callState === 'ringing'
                  ? 'Ringing...'
                  : callState === 'initiating'
                  ? 'Calling...'
                  : callState === 'ended'
                  ? 'Call ended'
                  : 'Connecting...'}
              </Text>
            </View>

            <TouchableOpacity
              style={{ marginRight: Spacing.sm }}
              onPress={() => setShowQualityPanel((v) => !v)}
            >
              <Ionicons
                name={encryptionVerified ? 'shield-checkmark' : 'shield-outline'}
                size={18}
                color={encryptionVerified ? Colors.success : Colors.textMuted}
              />
            </TouchableOpacity>
            <TouchableOpacity style={styles.endCallSmall} onPress={endCall}>
              <Text style={styles.endCallText}>End Call</Text>
            </TouchableOpacity>
          </BlurView>
        </Animated.View>

        {/* Call Quality Metrics Overlay */}
        {showQualityPanel && callState === 'connected' && (
          <View style={styles.qualityOverlay}>
            <BlurView intensity={80} tint="dark" style={styles.qualityPanel}>
              <View style={styles.qualityHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.xs }}>
                  <Ionicons
                    name={encryptionVerified ? 'shield-checkmark' : 'shield-outline'}
                    size={16}
                    color={encryptionVerified ? Colors.success : Colors.textMuted}
                  />
                  <Text style={styles.qualityTitle}>
                    {encryptionVerified ? 'Encrypted (DTLS-SRTP)' : 'Encryption pending...'}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setShowQualityPanel(false)}>
                  <Ionicons name="close-circle" size={18} color={Colors.textSecondary} />
                </TouchableOpacity>
              </View>
              {callQuality && (
                <View style={styles.qualityGrid}>
                  <View style={styles.qualityStat}>
                    <Text style={styles.qualityValue}>{callQuality.qualityLabel}</Text>
                    <Text style={styles.qualityStatLabel}>Quality</Text>
                  </View>
                  <View style={styles.qualityStat}>
                    <Text style={styles.qualityValue}>{Math.round(callQuality.rtt * 1000)}ms</Text>
                    <Text style={styles.qualityStatLabel}>Latency</Text>
                  </View>
                  <View style={styles.qualityStat}>
                    <Text style={styles.qualityValue}>{callQuality.packetLoss}</Text>
                    <Text style={styles.qualityStatLabel}>Pkt Loss</Text>
                  </View>
                  <View style={styles.qualityStat}>
                    <Text style={styles.qualityValue}>{callQuality.bitrate}kbps</Text>
                    <Text style={styles.qualityStatLabel}>Bitrate</Text>
                  </View>
                </View>
              )}
            </BlurView>
          </View>
        )}

        {/* Picture-in-Picture (Self) - Glassmorphism border */}
        <View style={[styles.pipContainer, { top: insets.top + 80 }]}>
          <BlurView intensity={20} tint="dark" style={styles.pipBorder}>
            <View style={styles.pipVideo}>
              {isVideoOff ? (
                <View style={styles.videoOffContainer}>
                  <Ionicons name="videocam-off" size={32} color={Colors.text} />
                </View>
              ) : localStream ? (
                <CallMediaView stream={localStream} muted mirror={isFrontCamera} style={styles.selfVideoPlaceholder} />
              ) : (
                <View style={styles.selfVideoPlaceholder}>
                  <Ionicons name="person" size={40} color={Colors.primary} />
                </View>
              )}
            </View>
          </BlurView>
          <TouchableOpacity style={styles.flipButton} onPress={flipCamera}>
            <Ionicons name="camera-reverse" size={18} color={Colors.text} />
          </TouchableOpacity>
        </View>

        {/* Live Transcription - Glassmorphism overlay */}
        {showTranscription && (
          <View style={styles.transcriptionContainer}>
            <BlurView intensity={80} tint="dark" style={styles.transcriptionOverlay}>
              <View style={styles.transcriptionHeader}>
                <View style={styles.transcriptionTitle}>
                  <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                    <View style={styles.recordingDot} />
                  </Animated.View>
                  <Ionicons name="sparkles" size={14} color={Colors.primary} />
                  <Text style={styles.transcriptionLabel}>Newell AI • Live Transcription</Text>
                </View>
                <TouchableOpacity onPress={() => setShowTranscription(false)}>
                  <Ionicons name="close-circle" size={20} color={Colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView
                ref={transcriptScrollRef}
                style={styles.transcriptionScroll}
                showsVerticalScrollIndicator={false}
              >
                {transcript.map((entry) => (
                  <View key={entry.id} style={styles.transcriptEntry}>
                    <Text style={styles.transcriptSpeaker}>
                      {entry.speaker}:
                    </Text>
                    <Text style={styles.transcriptText}>
                      {entry.text}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </BlurView>
          </View>
        )}
      </View>

      {/* Bottom Controls - Glassmorphism */}
      <Animated.View
        style={[
          styles.bottomControlsContainer,
          {
            paddingBottom: insets.bottom + Spacing.lg,
            opacity: controlsAnim,
          },
        ]}
      >
        <BlurView intensity={60} tint="dark" style={styles.bottomControls}>
          <TouchableOpacity
            style={[styles.controlButton, isMuted && styles.controlButtonActive]}
            onPress={toggleMute}
          >
            <Ionicons
              name={isMuted ? 'mic-off' : 'mic'}
              size={24}
              color={isMuted ? Colors.background : Colors.text}
            />
            <Text style={[styles.controlLabel, isMuted && styles.controlLabelActive]}>
              Mute
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.controlButton, isVideoOff && styles.controlButtonActive]}
            onPress={toggleVideo}
          >
            <Ionicons
              name={isVideoOff ? 'videocam-off' : 'videocam'}
              size={24}
              color={isVideoOff ? Colors.background : Colors.text}
            />
            <Text style={[styles.controlLabel, isVideoOff && styles.controlLabelActive]}>
              Video Off
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.controlButton}
            onPress={flipCamera}
          >
            <Ionicons name="camera-reverse" size={24} color={Colors.text} />
            <Text style={styles.controlLabel}>Flip Camera</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.controlButton, showTranscription && styles.controlButtonActive]}
            onPress={toggleTranscription}
          >
            <Ionicons
              name="text"
              size={24}
              color={showTranscription ? Colors.background : Colors.text}
            />
            <Text style={[styles.controlLabel, showTranscription && styles.controlLabelActive]}>
              Transcript
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.controlButton, isSharingScreen && styles.controlButtonScreen]}
            onPress={toggleScreenShare}
          >
            <Ionicons
              name="desktop-outline"
              size={24}
              color={isSharingScreen ? Colors.background : Colors.text}
            />
            <Text style={[styles.controlLabel, isSharingScreen && styles.controlLabelScreen]}>
              {isSharingScreen ? 'Stop Share' : 'Share'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.controlButton,
              isRecording && styles.controlButtonRecording,
              !callRecorder.isAvailable && styles.controlButtonDisabled,
            ]}
            onPress={toggleRecording}
          >
            <Ionicons
              name={isRecording ? 'stop-circle' : 'radio-button-on'}
              size={24}
              color={isRecording ? Colors.white : Colors.text}
            />
            <Text style={[styles.controlLabel, isRecording && styles.controlLabelRecording]}>
              {isRecording ? 'Stop Rec' : 'Record'}
            </Text>
          </TouchableOpacity>
        </BlurView>
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  mainVideo: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  videoPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1f2e',
  },
  remoteAvatarContainer: {
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topBarContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: Spacing.md,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border + '40',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(51, 65, 85, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  callInfo: {
    alignItems: 'center',
  },
  callerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  callerAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  callerName: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  callDuration: {
    ...Typography.caption,
    color: Colors.primary,
    marginTop: 2,
  },
  endCallSmall: {
    backgroundColor: Colors.error,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  endCallText: {
    ...Typography.bodySmall,
    color: Colors.text,
    fontWeight: '600',
  },
  pipContainer: {
    position: 'absolute',
    right: Spacing.md,
    width: 110,
    height: 150,
  },
  pipBorder: {
    width: '100%',
    height: '100%',
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: Colors.primary,
    backgroundColor: Colors.glassBg,
  },
  pipVideo: {
    flex: 1,
  },
  selfVideoPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.surface,
  },
  videoOffContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  flipButton: {
    position: 'absolute',
    bottom: Spacing.xs,
    right: Spacing.xs,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  transcriptionContainer: {
    position: 'absolute',
    bottom: 130,
    left: Spacing.md,
    right: Spacing.md,
    maxHeight: 200,
  },
  transcriptionOverlay: {
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.primary + '60',
    backgroundColor: Colors.glassBg,
    overflow: 'hidden',
  },
  transcriptionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  transcriptionTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.error,
  },
  transcriptionLabel: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '600',
  },
  transcriptionScroll: {
    maxHeight: 140,
  },
  transcriptEntry: {
    marginBottom: Spacing.sm,
  },
  transcriptSpeaker: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '600',
  },
  transcriptText: {
    ...Typography.bodySmall,
    color: Colors.text,
    lineHeight: 20,
  },
  bottomControlsContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: Spacing.md,
  },
  bottomControls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border + '40',
  },
  controlButton: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(51, 65, 85, 0.6)',
  },
  controlButtonActive: {
    backgroundColor: Colors.primary,
  },
  controlButtonScreen: {
    backgroundColor: Colors.warning,
  },
  controlButtonRecording: {
    backgroundColor: Colors.error,
  },
  controlButtonDisabled: {
    opacity: 0.4,
  },
  controlLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 4,
    fontSize: 10,
  },
  controlLabelActive: {
    color: Colors.background,
  },
  controlLabelScreen: {
    color: Colors.background,
  },
  controlLabelRecording: {
    color: Colors.white,
  },
  qualityOverlay: {
    position: 'absolute',
    top: 100,
    left: Spacing.lg,
    right: Spacing.lg,
    zIndex: 10,
  },
  qualityPanel: {
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.success + '40',
    overflow: 'hidden',
  },
  qualityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  qualityTitle: {
    ...Typography.caption,
    color: Colors.success,
    fontWeight: '600',
  },
  qualityGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  qualityStat: {
    alignItems: 'center',
  },
  qualityValue: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '700',
    fontSize: 14,
  },
  qualityStatLabel: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontSize: 10,
    marginTop: 2,
  },
});
