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

export default function VideoCallScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams();
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isFrontCamera, setIsFrontCamera] = useState(true);
  const [callDuration, setCallDuration] = useState(0);
  const [showTranscription, setShowTranscription] = useState(false);
  const [transcriptionText, setTranscriptionText] = useState('');

  const fadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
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
    if (!showTranscription) {
      // Simulate live transcription
      setTranscriptionText(
        'Sarah: ... so the main goal for this sprint is to finalize the API integration...'
      );
    }
  };

  const endCall = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    router.back();
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Main Video (Remote) */}
      <View style={styles.mainVideo}>
        <View style={styles.videoPlaceholder}>
          <Ionicons name="person" size={120} color={Colors.primary} />
        </View>

        {/* Top Bar */}
        <View style={[styles.topBar, { paddingTop: insets.top + Spacing.sm }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconButton}>
            <Ionicons name="chevron-back" size={24} color={Colors.text} />
          </TouchableOpacity>

          <View style={styles.callInfo}>
            <Text style={styles.callerName}>@SarahJ</Text>
            <Text style={styles.callDuration}>{formatDuration(callDuration)}</Text>
          </View>

          <View style={{ width: 40 }} />
        </View>

        {/* Picture-in-Picture (Self) */}
        <View style={styles.pipContainer}>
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
          <TouchableOpacity style={styles.flipButton} onPress={flipCamera}>
            <Ionicons name="camera-reverse" size={20} color={Colors.text} />
          </TouchableOpacity>
        </View>

        {/* Live Transcription */}
        {showTranscription && (
          <View style={styles.transcriptionOverlay}>
            <View style={styles.transcriptionHeader}>
              <Ionicons name="sparkles" size={14} color={Colors.primary} />
              <Text style={styles.transcriptionLabel}>Live Transcription</Text>
            </View>
            <Text style={styles.transcriptionText}>{transcriptionText}</Text>
          </View>
        )}
      </View>

      {/* Bottom Controls */}
      <View style={[styles.bottomControls, { paddingBottom: insets.bottom + Spacing.lg }]}>
        <View style={styles.controlsRow}>
          <TouchableOpacity
            style={[styles.controlButton, isMuted && styles.controlButtonActive]}
            onPress={toggleMute}
          >
            <Ionicons
              name={isMuted ? 'mic-off' : 'mic'}
              size={28}
              color={isMuted ? Colors.background : Colors.text}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.controlButton, isVideoOff && styles.controlButtonActive]}
            onPress={toggleVideo}
          >
            <Ionicons
              name={isVideoOff ? 'videocam-off' : 'videocam'}
              size={28}
              color={isVideoOff ? Colors.background : Colors.text}
            />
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
          </TouchableOpacity>

          <TouchableOpacity style={styles.endCallButton} onPress={endCall}>
            <Ionicons name="call" size={28} color={Colors.text} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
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
    backgroundColor: Colors.surfaceLight,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(30, 41, 59, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  callInfo: {
    alignItems: 'center',
  },
  callerName: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 2,
  },
  callDuration: {
    ...Typography.caption,
    color: Colors.primary,
  },
  pipContainer: {
    position: 'absolute',
    top: 100,
    right: Spacing.lg,
    width: 120,
    height: 160,
  },
  pipVideo: {
    width: '100%',
    height: '100%',
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: Colors.primary,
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
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  transcriptionOverlay: {
    position: 'absolute',
    bottom: 120,
    left: Spacing.lg,
    right: Spacing.lg,
    backgroundColor: 'rgba(30, 41, 59, 0.95)',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  transcriptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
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
  bottomControls: {
    backgroundColor: Colors.background,
    paddingTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  controlButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  controlButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  endCallButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.error,
    justifyContent: 'center',
    alignItems: 'center',
    transform: [{ rotate: '135deg' }],
  },
});
