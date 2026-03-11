import { View, Text, StyleSheet, Animated } from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTextGeneration } from '@fastshot/ai';

type Tone = 'professional' | 'urgent' | 'friendly' | 'neutral' | 'tense';

interface ToneAnalysisBadgeProps {
  message: string;
  onToneDetected?: (tone: Tone) => void;
}

export function ToneAnalysisBadge({ message, onToneDetected }: ToneAnalysisBadgeProps) {
  const [tone, setTone] = useState<Tone>('neutral');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const glowAnim = useRef(new Animated.Value(0.5)).current;

  const { generateText } = useTextGeneration();

  const analyzeTone = useCallback(async () => {
    if (message.length < 5) {
      setTone('neutral');
      return;
    }

    setIsAnalyzing(true);

    try {
      const prompt = `Analyze the tone of this message and respond with ONLY ONE WORD from this list: professional, urgent, friendly, neutral, tense.

Message: "${message}"

Respond with only one word - no explanation, no punctuation.`;

      const result = await generateText(prompt, {
        temperature: 0.3,
      });

      const detectedTone = (result?.trim().toLowerCase() || 'neutral') as Tone;

      // Validate the tone
      const validTones: Tone[] = ['professional', 'urgent', 'friendly', 'neutral', 'tense'];
      const finalTone = validTones.includes(detectedTone) ? detectedTone : 'neutral';

      setTone(finalTone);
      onToneDetected?.(finalTone);
    } catch (error) {
      console.error('Failed to analyze tone:', error);
      setTone('neutral');
    } finally {
      setIsAnalyzing(false);
    }
  }, [generateText, message, onToneDetected]);

  useEffect(() => {
    // Run analysis when message changes
    void analyzeTone();
  }, [analyzeTone]);

  useEffect(() => {
    // Glow animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0.5,
          duration: 1200,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [glowAnim]);


  const getToneColor = () => {
    switch (tone) {
      case 'professional':
        return Colors.primary;
      case 'urgent':
        return Colors.error;
      case 'friendly':
        return Colors.securityGreen;
      case 'tense':
        return Colors.warning;
      default:
        return Colors.textMuted;
    }
  };

  const getToneIcon = (): keyof typeof Ionicons.glyphMap => {
    switch (tone) {
      case 'professional':
        return 'briefcase';
      case 'urgent':
        return 'alert-circle';
      case 'friendly':
        return 'happy';
      case 'tense':
        return 'warning';
      default:
        return 'remove-circle';
    }
  };

  const getToneLabel = () => {
    return tone.charAt(0).toUpperCase() + tone.slice(1);
  };

  if (isAnalyzing) {
    return (
      <Animated.View style={[styles.badge, { opacity: glowAnim }]}>
        <View style={[styles.indicator, { backgroundColor: Colors.primary + '40' }]} />
        <Text style={[styles.label, { color: Colors.primary }]}>Scanning...</Text>
      </Animated.View>
    );
  }

  const toneColor = getToneColor();

  return (
    <View style={styles.badge}>
      <Animated.View
        style={[
          styles.glowRing,
          {
            borderColor: toneColor,
            opacity: glowAnim.interpolate({
              inputRange: [0.5, 1],
              outputRange: [0.3, 0.6],
            }),
          },
        ]}
      />
      <View style={[styles.indicator, { backgroundColor: toneColor }]}>
        <Ionicons name={getToneIcon()} size={10} color={Colors.background} />
      </View>
      <Text style={[styles.label, { color: toneColor }]}>{getToneLabel()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.glassBg,
    position: 'relative',
  },
  glowRing: {
    position: 'absolute',
    left: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
  },
  indicator: {
    width: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  label: {
    ...Typography.caption,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
