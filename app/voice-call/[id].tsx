import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, useRef, useEffect } from 'react';
import * as Haptics from 'expo-haptics';
import { useAudioTranscription } from '@fastshot/ai';

export default function VoiceCallScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams();
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaker, setIsSpeaker] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [isRecordingForTranscription, setIsRecordingForTranscription] = useState(false);
  const [transcription, setTranscription] = useState('');

  const pulseAnim = useRef(new Animated.Value(1)).current;

  const { transcribeAudio, isLoading: isTranscribing } = useAudioTranscription();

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

    // Call duration timer
    const timer = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, []);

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

  const endCall = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    router.back();
  };

  const startVoiceToText = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsRecordingForTranscription(true);

    // Simulate recording and transcription
    // In production, you would capture actual audio
    setTimeout(async () => {
      setIsRecordingForTranscription(false);
      // Mock transcription result
      setTranscription('This is a simulated voice-to-text transcription...');
    }, 3000);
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

      {/* Voice-to-Text AI Feature */}
      {transcription && (
        <View style={styles.transcriptionContainer}>
          <View style={styles.transcriptionHeader}>
            <Ionicons name="sparkles" size={16} color={Colors.primary} />
            <Text style={styles.transcriptionLabel}>Newell AI Transcription</Text>
          </View>
          <Text style={styles.transcriptionText}>{transcription}</Text>
        </View>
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
            style={[
              styles.controlButton,
              isRecordingForTranscription && styles.controlButtonActive,
            ]}
            onPress={startVoiceToText}
            disabled={isTranscribing}
          >
            <Ionicons
              name="text"
              size={28}
              color={isRecordingForTranscription ? Colors.background : Colors.text}
            />
            <Text
              style={[
                styles.controlLabel,
                isRecordingForTranscription && styles.controlLabelActive,
              ]}
            >
              {isRecordingForTranscription ? 'Recording...' : 'Voice-to-Text'}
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
    paddingVertical: Spacing.xxl,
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
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  transcriptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  transcriptionLabel: {
    ...Typography.caption,
    color: Colors.primary,
    marginLeft: Spacing.xs,
    fontWeight: '600',
  },
  transcriptionText: {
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
