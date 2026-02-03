import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, useRef, useEffect } from 'react';
import * as Haptics from 'expo-haptics';
import { useTextGeneration } from '@fastshot/ai';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface TranscriptEntry {
  id: string;
  speaker: string;
  text: string;
  timestamp: Date;
}

// Simulated live transcription entries
const MOCK_TRANSCRIPT: TranscriptEntry[] = [
  { id: '1', speaker: 'Sarah', text: 'Hey! Thanks for joining. I wanted to discuss the project timeline.', timestamp: new Date() },
  { id: '2', speaker: 'You', text: 'Of course! I\'ve been looking at the roadmap and have some thoughts.', timestamp: new Date() },
  { id: '3', speaker: 'Sarah', text: 'Great. So the main goal for this sprint is to finalize the API integration...', timestamp: new Date() },
];

export default function VideoCallScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams();
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isFrontCamera, setIsFrontCamera] = useState(true);
  const [callDuration, setCallDuration] = useState(0);
  const [showTranscription, setShowTranscription] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>(MOCK_TRANSCRIPT);
  const [showControls, setShowControls] = useState(true);

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const controlsAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const transcriptScrollRef = useRef<ScrollView>(null);

  const { generateText } = useTextGeneration();

  // Call duration timer
  useEffect(() => {
    const timer = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Simulate live transcription updates
  useEffect(() => {
    if (showTranscription) {
      const transcriptionSimulator = setInterval(() => {
        const newEntries = [
          { speaker: 'Sarah', text: 'And I think we should prioritize the user experience improvements.' },
          { speaker: 'You', text: 'Agreed. The feedback from the beta users was really helpful.' },
          { speaker: 'Sarah', text: 'Let\'s schedule a follow-up next week to review progress.' },
        ];

        const randomEntry = newEntries[Math.floor(Math.random() * newEntries.length)];
        const newTranscriptEntry: TranscriptEntry = {
          id: Date.now().toString(),
          speaker: randomEntry.speaker,
          text: randomEntry.text,
          timestamp: new Date(),
        };

        setTranscript((prev) => [...prev.slice(-8), newTranscriptEntry]);

        setTimeout(() => {
          transcriptScrollRef.current?.scrollToEnd({ animated: true });
        }, 100);
      }, 5000);

      return () => clearInterval(transcriptionSimulator);
    }
  }, [showTranscription]);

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
  }, [showTranscription]);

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
  }, [showControls]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const toggleMute = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsMuted(!isMuted);
  };

  const toggleVideo = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsVideoOff(!isVideoOff);
  };

  const flipCamera = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsFrontCamera(!isFrontCamera);
  };

  const toggleTranscription = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowTranscription(!showTranscription);
  };

  const endCall = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    // Navigate to call summary with transcript
    const transcriptText = transcript.map(t => `${t.speaker}: ${t.text}`).join('\n');
    router.replace({
      pathname: '/call-summary',
      params: {
        duration: callDuration.toString(),
        callerName: 'Sarah Johnson',
        callerHandle: '@SarahJ',
        callType: 'video',
        transcript: transcriptText,
      },
    });
  };

  const handleScreenTap = () => {
    setShowControls(true);
  };

  return (
    <TouchableOpacity
      style={styles.container}
      activeOpacity={1}
      onPress={handleScreenTap}
    >
      <StatusBar style="light" />

      {/* Main Video (Remote) */}
      <View style={styles.mainVideo}>
        <View style={styles.videoPlaceholder}>
          <View style={styles.remoteAvatarContainer}>
            <Ionicons name="person" size={120} color={Colors.primary} />
          </View>
        </View>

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
              onPress={() => router.back()}
              style={styles.iconButton}
            >
              <Ionicons name="chevron-back" size={24} color={Colors.text} />
            </TouchableOpacity>

            <View style={styles.callInfo}>
              <View style={styles.callerRow}>
                <View style={styles.callerAvatar}>
                  <Ionicons name="person" size={16} color={Colors.primary} />
                </View>
                <Text style={styles.callerName}>@SarahJ</Text>
              </View>
              <Text style={styles.callDuration}>{formatDuration(callDuration)}</Text>
            </View>

            <TouchableOpacity style={styles.endCallSmall} onPress={endCall}>
              <Text style={styles.endCallText}>End Call</Text>
            </TouchableOpacity>
          </BlurView>
        </Animated.View>

        {/* Picture-in-Picture (Self) - Glassmorphism border */}
        <View style={[styles.pipContainer, { top: insets.top + 80 }]}>
          <BlurView intensity={20} tint="dark" style={styles.pipBorder}>
            <View style={styles.pipVideo}>
              {isVideoOff ? (
                <View style={styles.videoOffContainer}>
                  <Ionicons name="videocam-off" size={32} color={Colors.text} />
                </View>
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
              Voice-to-Text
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
  controlLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 4,
    fontSize: 10,
  },
  controlLabelActive: {
    color: Colors.background,
  },
});
