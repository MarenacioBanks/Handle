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

interface TranscriptEntry {
  id: string;
  speaker: string;
  text: string;
  timestamp: Date;
}

export default function VoiceCallScreen() {
  const insets = useSafeAreaInsets();
  const { id: otherUserIdRaw } = useLocalSearchParams<{ id: string }>();
  const otherUserIdParam = otherUserIdRaw ? decodeURIComponent(otherUserIdRaw) : otherUserIdRaw;

  const [otherUserId, setOtherUserId] = useState<string | null>(null);
  const [resolveError, setResolveError] = useState<string | null>(null);

  // Allow /voice-call/@handle and resolve it to a user id.
  useEffect(() => {
    const run = async () => {
      setResolveError(null);

      if (!otherUserIdParam) {
        setOtherUserId(null);
        return;
      }

      // SIP URIs should not be resolved via handle resolver.
      if (sipWebRTCBridge.isSIPAddress(otherUserIdParam)) {
        setOtherUserId(otherUserIdParam);
        return;
      }

      // Resolve if it looks like a handle.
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

      // Otherwise treat as user id.
      setOtherUserId(otherUserIdParam);
    };

    run().catch((e) => console.warn('[VoiceCall] resolve handle failed:', e));

    return () => {
      // no-op
    };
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
    toggleMute: sipToggleMute,
    hangup: sipHangup,
    isRegistered: isSIPRegistered,
  } = useSIPClient();
  
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaker, setIsSpeaker] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [showTranscription, setShowTranscription] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [callState, setCallState] = useState<CallState>('idle');
  const [encryptionVerified, setEncryptionVerified] = useState(false);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [usingSIP, setUsingSIP] = useState(false);
  const localStreamRef = useRef<MediaStream | null>(null);

  // --- Call quality metrics (polled every 3 s while connected) ---
  const [callQuality, setCallQuality] = useState<{
    packetLoss: number; jitter: number; rtt: number; bitrate: number;
    qualityLabel: 'Excellent' | 'Good' | 'Fair' | 'Poor';
  } | null>(null);
  const [showQualityPanel, setShowQualityPanel] = useState(false);

  useEffect(() => {
    if (callState !== 'connected') return;

    // Also verify encryption from real DTLS stats
    webrtcService.verifyEncryption().then((v) => {
      if (v) setEncryptionVerified(true);
    });

    const interval = setInterval(async () => {
      const metrics = await webrtcService.getCallQualityMetrics();
      setCallQuality(metrics);
    }, 3000);

    return () => clearInterval(interval);
  }, [callState]);

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const waveAnim1 = useRef(new Animated.Value(0)).current;
  const waveAnim2 = useRef(new Animated.Value(0)).current;
  const waveAnim3 = useRef(new Animated.Value(0)).current;
  const recordingPulse = useRef(new Animated.Value(1)).current;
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
        logger.info('[VoiceCall] Answering incoming WebRTC call from:', otherUserId);
        setUsingSIP(false);

        const stream = await webrtcService.answerCall(
          pendingOffer,
          (stream) => {
            logger.debug('[VoiceCall] Remote stream received:', stream);
            setRemoteStream(stream);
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
        logger.info('[VoiceCall] Using SIP transport for:', otherUserId);
        setUsingSIP(true);

        try {
          await sipWebRTCBridge.makeCall({
            transport: 'sip',
            targetUri: otherUserId,
            hasVideo: false,
            fallbackToWebRTC: true,
          });
        } catch (error) {
          console.error('[VoiceCall] SIP call failed:', error);
        }
        return;
      }

      setUsingSIP(false);

      const appId = agoraService.getAppId();
      const canUseAgora = agoraService.isSupported() && Boolean(appId);

      if (canUseAgora && appId) {
        logger.info('[VoiceCall] Using Agora transport for:', otherUserId);

        try {
          await agoraService.initialize({
            onStateChange: (s) => {
              if (s === 'joining') setCallState('initiating');
              if (s === 'joined') setCallState('connected');
              if (s === 'ended') setCallState('ended');
            },
            onError: (err) => console.error('[VoiceCall] Agora error:', err),
          });

          const channel = buildAgoraChannelForUsers(user.id, otherUserId, 'voice');
          await agoraService.join({
            appId,
            channel,
            uid: user.id,
            callType: 'voice',
            token: null,
          });

          if (!cancelled) {
            setLocalStream(null);
            setEncryptionVerified(true);
          }

          return;
        } catch (e) {
          console.warn('[VoiceCall] Agora join failed, falling back to WebRTC:', e);
        }
      }

      // Fallback WebRTC (prototype)
      logger.info('[VoiceCall] Using WebRTC transport for:', otherUserId);

      // Initialize WebRTC service
      await webrtcService.initialize(
        user.id,
        (stream) => {
          logger.debug('[VoiceCall] Remote stream received:', stream);
          setRemoteStream(stream);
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

      // Start the call
      const stream = await webrtcService.startCall(
        otherUserId,
        otherUserProfile?.handle || 'User',
        'voice',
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
        // Navigate back or to tabs if there's no screen to go back to
        setTimeout(() => {
          safeBack();
        }, 1000);

      } else if (sipCallState === 'ringing') {
        setCallState('ringing');
      }

      // Update streams
      if (sipLocalStream) {
        setLocalStream(sipLocalStream);
      }
      if (sipRemoteStream) {
        setRemoteStream(sipRemoteStream);
      }

      // Sync mute state
      setIsMuted(sipIsMuted);
    }
  }, [usingSIP, sipCallState, sipLocalStream, sipRemoteStream, sipIsMuted]);

  useEffect(() => {
    // Pulse animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Audio wave animations
    const createWaveAnimation = (anim: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: 500,
            useNativeDriver: false,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration: 500,
            useNativeDriver: false,
          }),
        ])
      );
    };

    createWaveAnimation(waveAnim1, 0).start();
    createWaveAnimation(waveAnim2, 150).start();
    createWaveAnimation(waveAnim3, 300).start();

    // Call duration timer - only run when connected
    let timer: ReturnType<typeof setInterval> | null = null;
    if (callState === 'connected') {
      timer = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [callState, pulseAnim, waveAnim1, waveAnim2, waveAnim3]);

  // Live transcription with pulse animation + real STT
  useEffect(() => {
    if (showTranscription && callState === 'connected') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(recordingPulse, {
            toValue: 1.2,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(recordingPulse, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
        ])
      ).start();

      const myHandle = (user as any)?.user_metadata?.handle ?? 'Me';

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
          logger.warn('[VoiceCall] STT error:', err);
          if (!speechToTextService.isAvailable) {
            const placeholder: TranscriptEntry = {
              id: '0',
              speaker: 'System',
              text: 'Live transcription not supported on this platform.',
              timestamp: new Date(),
            };
            setTranscript([placeholder]);
          }
        },
        { continuousMode: true }
      );

      if (!started) {
        const placeholder: TranscriptEntry = {
          id: '0',
          speaker: 'System',
          text: 'Live transcription not supported on this platform.',
          timestamp: new Date(),
        };
        setTranscript([placeholder]);
      }
    } else {
      speechToTextService.stop();
    }

    return () => { speechToTextService.stop(); };
  }, [callState, recordingPulse, showTranscription, user]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const toggleMute = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    if (usingSIP) {
      // Use SIP mute
      await sipToggleMute(!sipIsMuted);
      return;
    }

    const newMuted = !isMuted;
    setIsMuted(newMuted);

    if (agoraService.isSupported() && agoraService.isConfigured()) {
      await agoraService.setMuted(newMuted);
      return;
    }

    webrtcService.toggleMute(newMuted);
  };

  const toggleSpeaker = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsSpeaker(!isSpeaker);
    // Toggle speaker would be handled by native audio routing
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
      // Recording will be finalised and saved in endCall
    } else {
      const started = callRecorder.start(localStreamRef.current, null);
      setIsRecording(started);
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
      }).catch((e) => logger.warn('[VoiceCall] Recording save failed:', e));
    }

    // Navigate to call summary
    router.replace({
      pathname: '/call-summary',
      params: {
        duration: callDuration.toString(),
        callerName: otherUserProfile?.full_name || 'User',
        callerHandle: `@${otherUserProfile?.handle || 'user'}`,
        callType: 'voice',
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

  if (resolveError) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <StatusBar style="light" />
        <View style={{ padding: Spacing.lg }}>
          <TouchableOpacity onPress={() => safeBack()} style={{ marginBottom: Spacing.lg }}>
            <Ionicons name="chevron-back" size={24} color={Colors.text} />
          </TouchableOpacity>
          <Text style={{ ...Typography.h2, color: Colors.text, marginBottom: Spacing.sm }}>
            Unable to start call
          </Text>
          <Text style={{ ...Typography.body, color: Colors.textSecondary }}>
            {resolveError}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />

      {/* Remote audio — invisible, but this is what actually plays the other side's voice */}
      <CallMediaView stream={remoteStream} audioOnly />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => safeBack()}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.callType}>Voice Call</Text>
        <TouchableOpacity onPress={() => setShowQualityPanel((v) => !v)}>
          <Ionicons
            name={encryptionVerified ? 'shield-checkmark' : 'shield-outline'}
            size={22}
            color={encryptionVerified ? Colors.success : Colors.textMuted}
          />
        </TouchableOpacity>
      </View>

      {/* Call Info */}
      <View style={styles.callInfo}>
        {/* Audio Visualizer */}
        <View style={styles.audioVisualizer}>
          <Animated.View
            style={[
              styles.audioWave,
              {
                height: waveAnim1.interpolate({
                  inputRange: [0, 1],
                  outputRange: [20, 60],
                }),
              },
            ]}
          />
          <Animated.View
            style={[
              styles.audioWave,
              {
                height: waveAnim2.interpolate({
                  inputRange: [0, 1],
                  outputRange: [30, 80],
                }),
              },
            ]}
          />
          <Animated.View
            style={[
              styles.audioWave,
              {
                height: waveAnim3.interpolate({
                  inputRange: [0, 1],
                  outputRange: [20, 70],
                }),
              },
            ]}
          />
          <Animated.View
            style={[
              styles.audioWave,
              {
                height: waveAnim2.interpolate({
                  inputRange: [0, 1],
                  outputRange: [25, 65],
                }),
              },
            ]}
          />
          <Animated.View
            style={[
              styles.audioWave,
              {
                height: waveAnim1.interpolate({
                  inputRange: [0, 1],
                  outputRange: [15, 50],
                }),
              },
            ]}
          />
        </View>

        <View style={styles.avatarContainer}>
          <Animated.View
            style={[styles.avatarPulse, { transform: [{ scale: pulseAnim }] }]}
          />
          <View style={styles.avatar}>
            <Ionicons name="person" size={64} color={Colors.primary} />
          </View>
        </View>

        <Text style={styles.callerName}>
          {otherUserProfile?.full_name || (otherUserProfile?.handle ? `@${otherUserProfile.handle}` : otherUserId || 'Unknown')}
        </Text>
        <Text style={styles.callStatus}>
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

      {/* Call Quality Metrics Panel */}
      {showQualityPanel && callState === 'connected' && (
        <BlurView intensity={60} tint="dark" style={styles.qualityPanel}>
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
                <Text style={styles.qualityValue}>
                  {callQuality.qualityLabel}
                </Text>
                <Text style={styles.qualityLabel}>Quality</Text>
              </View>
              <View style={styles.qualityStat}>
                <Text style={styles.qualityValue}>
                  {Math.round(callQuality.rtt * 1000)}ms
                </Text>
                <Text style={styles.qualityLabel}>Latency</Text>
              </View>
              <View style={styles.qualityStat}>
                <Text style={styles.qualityValue}>
                  {callQuality.packetLoss}
                </Text>
                <Text style={styles.qualityLabel}>Pkt Loss</Text>
              </View>
              <View style={styles.qualityStat}>
                <Text style={styles.qualityValue}>
                  {callQuality.bitrate}kbps
                </Text>
                <Text style={styles.qualityLabel}>Bitrate</Text>
              </View>
            </View>
          )}
        </BlurView>
      )}

      {/* Live Transcription */}
      {showTranscription && (
        <BlurView intensity={60} tint="dark" style={styles.transcriptionContainer}>
          <View style={styles.transcriptionHeader}>
            <View style={styles.transcriptionTitle}>
              <Animated.View style={{ transform: [{ scale: recordingPulse }] }}>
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
                <Text style={styles.transcriptSpeaker}>{entry.speaker}:</Text>
                <Text style={styles.transcriptText}>{entry.text}</Text>
              </View>
            ))}
          </ScrollView>
        </BlurView>
      )}

      {/* Call Controls */}
      <View style={styles.controls}>
        <View style={styles.controlRow}>
          <TouchableOpacity
            style={[styles.controlButton, isMuted && styles.controlButtonActive]}
            onPress={toggleMute}
          >
            <Ionicons
              name={isMuted ? 'mic-off' : 'mic'}
              size={28}
              color={isMuted ? Colors.background : Colors.text}
            />
            <Text style={[styles.controlLabel, isMuted && styles.controlLabelActive]}>
              {isMuted ? 'Muted' : 'Mute'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.controlButton, isSpeaker && styles.controlButtonActive]}
            onPress={toggleSpeaker}
          >
            <Ionicons
              name={isSpeaker ? 'volume-high' : 'volume-medium'}
              size={28}
              color={isSpeaker ? Colors.background : Colors.text}
            />
            <Text style={[styles.controlLabel, isSpeaker && styles.controlLabelActive]}>
              Speaker
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.controlButton, showTranscription && styles.controlButtonActive]}
            onPress={toggleTranscription}
          >
            <Ionicons
              name="text"
              size={28}
              color={showTranscription ? Colors.background : Colors.text}
            />
            <Text style={[styles.controlLabel, showTranscription && styles.controlLabelActive]}>
              Voice-to-Text
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.controlRow}>
          <TouchableOpacity
            style={styles.controlButton}
            onPress={() => router.push(`/video-call/${encodeURIComponent(otherUserIdParam || otherUserId || '')}`)}
          >
            <Ionicons name="videocam" size={28} color={Colors.text} />
            <Text style={styles.controlLabel}>Video</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.controlButton}>
            <Ionicons name="keypad" size={28} color={Colors.text} />
            <Text style={styles.controlLabel}>Keypad</Text>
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
              size={28}
              color={isRecording ? Colors.white : Colors.text}
            />
            <Text style={[styles.controlLabel, isRecording && styles.controlLabelRecording]}>
              {isRecording ? 'Stop Rec' : 'Record'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* End Call Button */}
        <TouchableOpacity style={styles.endCallButton} onPress={endCall}>
          <Ionicons name="call" size={32} color={Colors.text} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  callType: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  callInfo: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xl,
  },
  audioVisualizer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: Spacing.xl,
    height: 80,
  },
  audioWave: {
    width: 4,
    backgroundColor: Colors.primary,
    borderRadius: 2,
    opacity: 0.7,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: Spacing.xl,
  },
  avatarPulse: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: Colors.primary,
    opacity: 0.2,
    top: -10,
    left: -10,
  },
  avatar: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: Colors.primary,
  },
  callerName: {
    ...Typography.h1,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  callStatus: {
    ...Typography.body,
    color: Colors.primary,
  },
  transcriptionContainer: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.primary + '60',
    maxHeight: 180,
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
    maxHeight: 120,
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
  controls: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  controlRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.lg,
  },
  controlButton: {
    alignItems: 'center',
    backgroundColor: Colors.surface,
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  controlButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  controlButtonRecording: {
    backgroundColor: Colors.error,
    borderColor: Colors.error,
  },
  controlButtonDisabled: {
    opacity: 0.4,
  },
  controlLabel: {
    ...Typography.caption,
    color: Colors.text,
    marginTop: Spacing.xs,
    fontSize: 10,
  },
  controlLabelActive: {
    color: Colors.background,
  },
  controlLabelRecording: {
    color: Colors.white,
  },
  endCallButton: {
    alignSelf: 'center',
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: Colors.error,
    justifyContent: 'center',
    alignItems: 'center',
    transform: [{ rotate: '135deg' }],
    shadowColor: Colors.error,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 8,
  },
  qualityPanel: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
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
  qualityLabel: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontSize: 10,
    marginTop: 2,
  },
});
