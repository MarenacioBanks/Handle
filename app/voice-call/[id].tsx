import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  ScrollView,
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

interface TranscriptEntry {
  id: string;
  speaker: string;
  text: string;
  timestamp: Date;
}

const MOCK_TRANSCRIPT: TranscriptEntry[] = [
  { id: '1', speaker: 'Sarah', text: 'Hey! Quick call about the project status.', timestamp: new Date() },
  { id: '2', speaker: 'You', text: 'Sure, what\'s on your mind?', timestamp: new Date() },
];

export default function VoiceCallScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams();
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaker, setIsSpeaker] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [showTranscription, setShowTranscription] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>(MOCK_TRANSCRIPT);

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const waveAnim1 = useRef(new Animated.Value(0)).current;
  const waveAnim2 = useRef(new Animated.Value(0)).current;
  const waveAnim3 = useRef(new Animated.Value(0)).current;
  const recordingPulse = useRef(new Animated.Value(1)).current;
  const transcriptScrollRef = useRef<ScrollView>(null);

  const { generateText } = useTextGeneration();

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
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration: 500,
            useNativeDriver: true,
          }),
        ])
      );
    };

    createWaveAnimation(waveAnim1, 0).start();
    createWaveAnimation(waveAnim2, 150).start();
    createWaveAnimation(waveAnim3, 300).start();

    // Call duration timer
    const timer = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Simulate live transcription
  useEffect(() => {
    if (showTranscription) {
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

      const transcriptionSimulator = setInterval(() => {
        const newEntries = [
          { speaker: 'Sarah', text: 'Let me check the timeline for the deliverables.' },
          { speaker: 'You', text: 'Sounds good, I can adjust my schedule accordingly.' },
          { speaker: 'Sarah', text: 'Perfect, let\'s sync again tomorrow.' },
        ];

        const randomEntry = newEntries[Math.floor(Math.random() * newEntries.length)];
        const newTranscriptEntry: TranscriptEntry = {
          id: Date.now().toString(),
          speaker: randomEntry.speaker,
          text: randomEntry.text,
          timestamp: new Date(),
        };

        setTranscript((prev) => [...prev.slice(-6), newTranscriptEntry]);

        setTimeout(() => {
          transcriptScrollRef.current?.scrollToEnd({ animated: true });
        }, 100);
      }, 4000);

      return () => clearInterval(transcriptionSimulator);
    }
  }, [showTranscription]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const toggleMute = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsMuted(!isMuted);
  };

  const toggleSpeaker = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsSpeaker(!isSpeaker);
  };

  const toggleTranscription = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowTranscription(!showTranscription);
  };

  const endCall = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const transcriptText = transcript.map(t => `${t.speaker}: ${t.text}`).join('\n');
    router.replace({
      pathname: '/call-summary',
      params: {
        duration: callDuration.toString(),
        callerName: 'Sarah Johnson',
        callerHandle: '@SarahJ',
        callType: 'voice',
        transcript: transcriptText,
      },
    });
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.callType}>Voice Call</Text>
        <View style={{ width: 24 }} />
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

        <Text style={styles.callerName}>@SarahJ</Text>
        <Text style={styles.callStatus}>{formatDuration(callDuration)}</Text>
      </View>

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
            onPress={() => router.push(`/video-call/${id}`)}
          >
            <Ionicons name="videocam" size={28} color={Colors.text} />
            <Text style={styles.controlLabel}>Video</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.controlButton}>
            <Ionicons name="keypad" size={28} color={Colors.text} />
            <Text style={styles.controlLabel}>Keypad</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.controlButton}>
            <Ionicons name="person-add" size={28} color={Colors.text} />
            <Text style={styles.controlLabel}>Add</Text>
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
  controlLabel: {
    ...Typography.caption,
    color: Colors.text,
    marginTop: Spacing.xs,
    fontSize: 10,
  },
  controlLabelActive: {
    color: Colors.background,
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
});
