/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { useTextGeneration, useAudioTranscription } from '@fastshot/ai';
import * as Haptics from 'expo-haptics';
import { AIThinkingIndicator } from './AIThinkingIndicator';

interface VoiceMessageBubbleProps {
  audioUri: string;
  duration: number;
  isFromUser: boolean;
  timestamp: Date;
  onPlayToggle?: () => void;
  isPlaying?: boolean;
}

export function VoiceMessageBubble({
  audioUri,
  duration,
  isFromUser,
  timestamp,
  onPlayToggle,
  isPlaying = false,
}: VoiceMessageBubbleProps) {
  const [showTranscript, setShowTranscript] = useState(false);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [summary, setSummary] = useState<string[] | null>(null);
  const [showSummary, setShowSummary] = useState(false);

  const waveAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  const { transcribeAudio, isLoading: isTranscribing, data: transcriptionData } = useAudioTranscription();
  const { generateText, isLoading: isSummarizing } = useTextGeneration();

  useEffect(() => {
    if (transcriptionData) {
      setTranscript(transcriptionData);
    }
  }, [transcriptionData]);

  useEffect(() => {
    if (isPlaying) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(waveAnim, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(waveAnim, {
            toValue: 0,
            duration: 500,
            useNativeDriver: true,
          }),
        ])
      ).start();

      Animated.timing(progressAnim, {
        toValue: 1,
        duration: duration * 1000,
        useNativeDriver: false,
      }).start();
    } else {
      waveAnim.stopAnimation();
      waveAnim.setValue(0);
    }
  }, [isPlaying, duration]);

  const handleTranscribe = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowTranscript(true);

    if (!transcript) {
      try {
        await transcribeAudio({ audioUri, language: 'en' });
      } catch (error) {
        console.error('Transcription error:', error);
      }
    }
  };

  const handleSummarize = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowSummary(true);

    if (!summary && transcript) {
      try {
        const result = await generateText(
          `Summarize this voice message transcript into 2-3 brief bullet points. Keep each point under 15 words:

"${transcript}"

Return only the bullet points, one per line, starting with a dash (-).`
        );

        if (result) {
          const bullets = result
            .split('\n')
            .filter((line) => line.trim().startsWith('-') || line.trim().startsWith('•'))
            .map((line) => line.replace(/^[-•]\s*/, '').trim())
            .slice(0, 3);
          setSummary(bullets);
        }
      } catch (error) {
        console.error('Summary error:', error);
      }
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View
      style={[
        styles.container,
        isFromUser ? styles.userMessage : styles.otherMessage,
      ]}
    >
      <View
        style={[
          styles.bubble,
          isFromUser ? styles.userBubble : styles.otherBubble,
        ]}
      >
        {/* Voice Message Player */}
        <View style={styles.playerContainer}>
          <TouchableOpacity
            style={styles.playButton}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onPlayToggle?.();
            }}
          >
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={20}
              color={isFromUser ? Colors.background : Colors.primary}
            />
          </TouchableOpacity>

          <View style={styles.waveformContainer}>
            {/* Waveform visualization */}
            <View style={styles.waveform}>
              {[...Array(20)].map((_, i) => (
                <Animated.View
                  key={i}
                  style={[
                    styles.waveBar,
                    {
                      height: 8 + Math.random() * 16,
                      backgroundColor: isFromUser
                        ? 'rgba(15, 23, 42, 0.6)'
                        : Colors.primary + '60',
                      transform: [
                        {
                          scaleY: isPlaying
                            ? waveAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0.6, 1 + Math.random() * 0.4],
                              })
                            : 1,
                        },
                      ],
                    },
                  ]}
                />
              ))}
            </View>

            {/* Progress bar */}
            <Animated.View
              style={[
                styles.progressBar,
                {
                  width: progressWidth,
                  backgroundColor: isFromUser
                    ? 'rgba(15, 23, 42, 0.3)'
                    : Colors.primary + '30',
                },
              ]}
            />
          </View>

          <Text
            style={[
              styles.duration,
              { color: isFromUser ? 'rgba(15, 23, 42, 0.7)' : Colors.textSecondary },
            ]}
          >
            {formatDuration(duration)}
          </Text>
        </View>

        {/* AI Actions */}
        <View style={styles.aiActions}>
          <TouchableOpacity
            style={[
              styles.aiButton,
              showTranscript && styles.aiButtonActive,
            ]}
            onPress={handleTranscribe}
          >
            <Ionicons
              name="document-text-outline"
              size={14}
              color={showTranscript ? Colors.background : Colors.primary}
            />
            <Text
              style={[
                styles.aiButtonText,
                showTranscript && styles.aiButtonTextActive,
              ]}
            >
              Transcript
            </Text>
          </TouchableOpacity>

          {transcript && (
            <TouchableOpacity
              style={[
                styles.aiButton,
                showSummary && styles.aiButtonActive,
              ]}
              onPress={handleSummarize}
            >
              <Ionicons
                name="list-outline"
                size={14}
                color={showSummary ? Colors.background : Colors.primary}
              />
              <Text
                style={[
                  styles.aiButtonText,
                  showSummary && styles.aiButtonTextActive,
                ]}
              >
                Summarize
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Transcript Section */}
        {showTranscript && (
          <BlurView intensity={20} tint="dark" style={styles.transcriptContainer}>
            <View style={styles.transcriptHeader}>
              <Ionicons name="sparkles" size={12} color={Colors.primary} />
              <Text style={styles.transcriptLabel}>AI Transcript</Text>
            </View>

            {isTranscribing ? (
              <AIThinkingIndicator
                visible={true}
                variant="dots"
                size="small"
                label="Transcribing..."
              />
            ) : transcript ? (
              <Text style={styles.transcriptText}>{transcript}</Text>
            ) : (
              <Text style={styles.transcriptError}>Failed to transcribe</Text>
            )}
          </BlurView>
        )}

        {/* Summary Section */}
        {showSummary && transcript && (
          <BlurView intensity={20} tint="dark" style={styles.summaryContainer}>
            <View style={styles.summaryHeader}>
              <Ionicons name="sparkles" size={12} color={Colors.primary} />
              <Text style={styles.summaryLabel}>Voice Summary</Text>
            </View>

            {isSummarizing ? (
              <AIThinkingIndicator
                visible={true}
                variant="dots"
                size="small"
                label="Summarizing..."
              />
            ) : summary ? (
              <View style={styles.bulletList}>
                {summary.map((bullet, index) => (
                  <View key={index} style={styles.bulletItem}>
                    <View style={styles.bulletDot} />
                    <Text style={styles.bulletText}>{bullet}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </BlurView>
        )}

        {/* Timestamp */}
        <Text
          style={[
            styles.timestamp,
            { color: isFromUser ? 'rgba(15, 23, 42, 0.5)' : Colors.textMuted },
          ]}
        >
          {timestamp.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
          })}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.md,
  },
  userMessage: {
    alignItems: 'flex-end',
  },
  otherMessage: {
    alignItems: 'flex-start',
  },
  bubble: {
    maxWidth: '85%',
    minWidth: 200,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  userBubble: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 4,
  },
  otherBubble: {
    backgroundColor: Colors.surface,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  playerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  playButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  waveformContainer: {
    flex: 1,
    height: 32,
    position: 'relative',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: BorderRadius.sm,
  },
  waveform: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 4,
  },
  waveBar: {
    width: 3,
    borderRadius: 1.5,
  },
  progressBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: BorderRadius.sm,
  },
  duration: {
    ...Typography.caption,
    fontWeight: '600',
    minWidth: 36,
    textAlign: 'right',
  },
  aiActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  aiButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
  },
  aiButtonActive: {
    backgroundColor: Colors.primary,
  },
  aiButtonText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '600',
  },
  aiButtonTextActive: {
    color: Colors.background,
  },
  transcriptContainer: {
    marginTop: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
    overflow: 'hidden',
    backgroundColor: Colors.glassBg,
  },
  transcriptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  transcriptLabel: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '600',
  },
  transcriptText: {
    ...Typography.bodySmall,
    color: Colors.text,
    lineHeight: 20,
  },
  transcriptError: {
    ...Typography.caption,
    color: Colors.error,
  },
  summaryContainer: {
    marginTop: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
    overflow: 'hidden',
    backgroundColor: Colors.glassBg,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  summaryLabel: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '600',
  },
  bulletList: {
    gap: Spacing.xs,
  },
  bulletItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary,
    marginTop: 6,
  },
  bulletText: {
    ...Typography.bodySmall,
    color: Colors.text,
    flex: 1,
    lineHeight: 18,
  },
  timestamp: {
    ...Typography.caption,
    marginTop: Spacing.sm,
    textAlign: 'right',
  },
});
