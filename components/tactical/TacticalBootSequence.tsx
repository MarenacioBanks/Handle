import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';
import { Colors, Spacing, Typography } from '@/constants/theme';
import { useEffect, useRef, useState } from 'react';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { isSupabaseConfigured } from '@/lib/supabase';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface TacticalBootSequenceProps {
  onComplete: () => void;
}

export function TacticalBootSequence({ onComplete }: TacticalBootSequenceProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  void isComplete;

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scanLineAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0.3)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  const bootSteps = isSupabaseConfigured
    ? [
        'INITIALIZING SECURE CHANNEL...',
        'VERIFYING ENCRYPTION KEYS...',
        'ESTABLISHING TACTICAL LINK...',
        'LOADING COMMAND PROTOCOLS...',
        'SYSTEM READY',
      ]
    : [
        'INITIALIZING SECURE CHANNEL...',
        'CLOUD BACKEND — PENDING CONFIG',
        'LOADING LOCAL PROTOCOLS...',
        'ENTERING PROTOTYPE MODE...',
        'LOCAL MODE ACTIVE',
      ];

  useEffect(() => {
    // Haptic feedback on mount
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    // Scan line animation
    Animated.loop(
      Animated.timing(scanLineAnim, {
        toValue: 1,
        duration: 1500,
        useNativeDriver: true,
      })
    ).start();

    // Glow animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 0.8,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0.3,
          duration: 600,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Progress animation
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 1500,
      useNativeDriver: false,
    }).start();

    // Step through boot sequence
    const stepInterval = setInterval(() => {
      setCurrentStep((prev) => {
        if (prev < bootSteps.length - 1) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          return prev + 1;
        }
        return prev;
      });
    }, 300);

    // Complete sequence after 1.5 seconds
    const completeTimer = setTimeout(() => {
      setIsComplete(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      // Fade out
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start(() => {
        onComplete();
      });
    }, 1500);

    return () => {
      clearInterval(stepInterval);
      clearTimeout(completeTimer);
    };
  }, [bootSteps.length, fadeAnim, glowAnim, onComplete, progressAnim, scanLineAnim]);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      <BlurView intensity={100} tint="dark" style={styles.blur}>
        {/* Scan lines */}
        <Animated.View
          style={[
            styles.scanLine,
            {
              transform: [
                {
                  translateY: scanLineAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, SCREEN_HEIGHT],
                  }),
                },
              ],
              opacity: scanLineAnim.interpolate({
                inputRange: [0, 0.5, 1],
                outputRange: [0, 0.5, 0],
              }),
            },
          ]}
        />

        {/* Content */}
        <View style={styles.content}>
          {/* Logo/Icon */}
          <Animated.View
            style={[
              styles.logoContainer,
              {
                opacity: glowAnim,
              },
            ]}
          >
            <View style={styles.logo}>
              <Text style={styles.logoText}>HANDLE</Text>
            </View>
          </Animated.View>

          {/* Boot steps */}
          <View style={styles.stepsContainer}>
            {bootSteps.map((step, index) => (
              <Animated.View
                key={index}
                style={[
                  styles.step,
                  {
                    opacity: index <= currentStep ? 1 : 0.3,
                  },
                ]}
              >
                <View
                  style={[
                    styles.stepIndicator,
                    {
                      backgroundColor:
                        index < currentStep
                          ? Colors.securityGreen
                          : index === currentStep
                          ? Colors.primary
                          : Colors.textMuted,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.stepText,
                    {
                      color:
                        index === currentStep
                          ? Colors.primary
                          : index < currentStep
                          ? Colors.securityGreen
                          : Colors.textMuted,
                    },
                  ]}
                >
                  {step}
                </Text>
                {index === currentStep && (
                  <Animated.View
                    style={[
                      styles.cursor,
                      {
                        opacity: glowAnim,
                      },
                    ]}
                  />
                )}
              </Animated.View>
            ))}
          </View>

          {/* Progress bar */}
          <View style={styles.progressContainer}>
            <View style={styles.progressBar}>
              <Animated.View
                style={[
                  styles.progressFill,
                  {
                    width: progressWidth,
                  },
                ]}
              />
            </View>
            <Text style={styles.progressText}>
              {Math.round((currentStep / (bootSteps.length - 1)) * 100)}%
            </Text>
          </View>

          {/* System info */}
          <View style={styles.systemInfo}>
            <Text style={styles.systemText}>TACTICAL OS v2.6.4</Text>
            <Text style={styles.systemText}>
              {isSupabaseConfigured ? 'SECURE BOOT ENABLED' : 'LOCAL PROTOTYPE MODE'}
            </Text>
          </View>
        </View>
      </BlurView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
  },
  blur: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 8,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
  },
  logoContainer: {
    marginBottom: Spacing.xxl * 2,
  },
  logo: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.primary + '10',
  },
  logoText: {
    ...Typography.h1,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 3,
  },
  stepsContainer: {
    width: '100%',
    maxWidth: 400,
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  stepIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  stepText: {
    ...Typography.bodySmall,
    fontFamily: 'monospace',
    letterSpacing: 1,
    fontWeight: '600',
  },
  cursor: {
    width: 8,
    height: 16,
    backgroundColor: Colors.primary,
    marginLeft: Spacing.xs,
  },
  progressContainer: {
    width: '100%',
    maxWidth: 400,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  progressBar: {
    flex: 1,
    height: 4,
    backgroundColor: Colors.surface,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 4,
  },
  progressText: {
    ...Typography.caption,
    color: Colors.primary,
    fontFamily: 'monospace',
    fontWeight: '700',
    minWidth: 45,
  },
  systemInfo: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  systemText: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontFamily: 'monospace',
    letterSpacing: 0.5,
  },
});
