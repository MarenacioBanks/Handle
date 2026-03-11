import { View, Text, StyleSheet, Animated, Modal } from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { useEffect, useRef, useState } from 'react';

// NOTE: This component uses locally-defined async helpers inside effects.
// Keeping logic inline avoids unstable function dependencies.
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';

interface EncryptionHandshakeProps {
  visible: boolean;
  onComplete: () => void;
  participantHandle: string;
}

type HandshakeStage =
  | 'initiating'
  | 'exchanging-keys'
  | 'verifying'
  | 'secured'
  | 'complete';

export function EncryptionHandshake({
  visible,
  onComplete,
  participantHandle,
}: EncryptionHandshakeProps) {
  const [stage, setStage] = useState<HandshakeStage>('initiating');
  const [progress, setProgress] = useState(0);

  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const lockRotateAnim = useRef(new Animated.Value(0)).current;
  const checkAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;

    const startHandshakeSequence = async () => {
      // Fade in animation
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 50,
          friction: 7,
          useNativeDriver: true,
        }),
      ]).start();

      // Glow pulse
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(glowAnim, {
            toValue: 0.3,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      ).start();

      const animateProgress = (from: number, to: number, duration: number): Promise<void> => {
        return new Promise((resolve) => {
          setProgress(from);
          Animated.timing(progressAnim, {
            toValue: to,
            duration,
            useNativeDriver: false,
          }).start(() => {
            setProgress(to);
            resolve();
          });
        });
      };

      const resetAnimations = () => {
        fadeAnim.setValue(0);
        scaleAnim.setValue(0.8);
        progressAnim.setValue(0);
        glowAnim.setValue(0);
        lockRotateAnim.setValue(0);
        checkAnim.setValue(0);
        setProgress(0);
        setStage('initiating');
      };

      // Stage 1: Initiating
      setStage('initiating');
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await animateProgress(0, 20, 800);

      // Stage 2: Exchanging keys
      setStage('exchanging-keys');
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await animateProgress(20, 50, 1000);

      // Stage 3: Verifying
      setStage('verifying');
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await animateProgress(50, 80, 800);

      // Lock rotation
      Animated.timing(lockRotateAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start();

      // Stage 4: Secured
      setStage('secured');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await animateProgress(80, 100, 600);

      // Show checkmark
      Animated.spring(checkAnim, {
        toValue: 1,
        tension: 50,
        friction: 5,
        useNativeDriver: true,
      }).start();

      // Wait a moment
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // Stage 5: Complete - fade out
      setStage('complete');
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 0.9,
          duration: 400,
          useNativeDriver: true,
        }),
      ]).start(() => {
        onComplete();
        resetAnimations();
      });
    };

    startHandshakeSequence();
  }, [checkAnim, fadeAnim, glowAnim, lockRotateAnim, onComplete, progressAnim, scaleAnim, visible]);

  // legacy implementation (moved into effect)
  /*
    // Fade in animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();

    // Glow pulse
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0.3,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Stage 1: Initiating
    setStage('initiating');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await animateProgress(0, 20, 800);

    // Stage 2: Exchanging keys
    setStage('exchanging-keys');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await animateProgress(20, 50, 1000);

    // Stage 3: Verifying
    setStage('verifying');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await animateProgress(50, 80, 800);

    // Lock rotation
    Animated.timing(lockRotateAnim, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
    }).start();

    // Stage 4: Secured
    setStage('secured');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await animateProgress(80, 100, 600);

    // Show checkmark
    Animated.spring(checkAnim, {
      toValue: 1,
      tension: 50,
      friction: 5,
      useNativeDriver: true,
    }).start();

    // Wait a moment
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Stage 5: Complete - fade out
    setStage('complete');
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 0.9,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onComplete();
      resetAnimations();
    });
  };

*/

  // (helpers now live inside the effect)


  const getStageMessage = (stage: HandshakeStage): string => {
    switch (stage) {
      case 'initiating':
        return 'Establishing Secure Connection...';
      case 'exchanging-keys':
        return 'Exchanging Encryption Keys...';
      case 'verifying':
        return 'Verifying Identity...';
      case 'secured':
        return 'Secure Line Established';
      case 'complete':
        return 'Connection Secured';
    }
  };

  const lockRotation = lockRotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Modal visible={visible} transparent animationType="none">
      <View style={styles.container}>
        <BlurView intensity={90} tint="dark" style={styles.overlay}>
          <Animated.View
            style={[
              styles.card,
              {
                opacity: fadeAnim,
                transform: [{ scale: scaleAnim }],
              },
            ]}
          >
            {/* Glow effect */}
            <Animated.View
              style={[
                styles.glowOuter,
                {
                  opacity: glowAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.2, 0.5],
                  }),
                },
              ]}
            />

            {/* Lock icon with animation */}
            <View style={styles.iconContainer}>
              <Animated.View
                style={[
                  styles.lockBackground,
                  {
                    transform: [{ rotate: lockRotation }],
                  },
                ]}
              >
                <View style={styles.lockCircle} />
              </Animated.View>

              <Ionicons
                name={stage === 'secured' ? 'shield-checkmark' : 'lock-closed'}
                size={48}
                color={stage === 'secured' ? Colors.success : Colors.primary}
              />

              {/* Checkmark overlay */}
              {stage === 'secured' && (
                <Animated.View
                  style={[
                    styles.checkOverlay,
                    {
                      opacity: checkAnim,
                      transform: [{ scale: checkAnim }],
                    },
                  ]}
                >
                  <Ionicons name="checkmark-circle" size={28} color={Colors.success} />
                </Animated.View>
              )}
            </View>

            {/* Title */}
            <Text style={styles.title}>Secure Line</Text>

            {/* Participant */}
            <Text style={styles.participant}>{participantHandle}</Text>

            {/* Stage message */}
            <Text style={styles.message}>{getStageMessage(stage)}</Text>

            {/* Progress bar */}
            <View style={styles.progressContainer}>
              <View style={styles.progressTrack}>
                <Animated.View
                  style={[
                    styles.progressBar,
                    {
                      width: progressAnim.interpolate({
                        inputRange: [0, 100],
                        outputRange: ['0%', '100%'],
                      }),
                      backgroundColor:
                        stage === 'secured' ? Colors.success : Colors.primary,
                    },
                  ]}
                />
              </View>
              <Text style={styles.progressText}>{Math.round(progress)}%</Text>
            </View>

            {/* Stage indicators */}
            <View style={styles.stageIndicators}>
              {['initiating', 'exchanging-keys', 'verifying', 'secured'].map(
                (s, index) => {
                  const stageIndex = ['initiating', 'exchanging-keys', 'verifying', 'secured'].indexOf(stage);
                  const currentIndex = ['initiating', 'exchanging-keys', 'verifying', 'secured'].indexOf(s);
                  const isActive = currentIndex <= stageIndex;

                  return (
                    <View
                      key={s}
                      style={[
                        styles.stageIndicator,
                        isActive && styles.stageIndicatorActive,
                        isActive && stage === 'secured' && styles.stageIndicatorSecured,
                      ]}
                    />
                  );
                }
              )}
            </View>

            {/* Encryption info */}
            <View style={styles.encryptionInfo}>
              <Ionicons name="key" size={12} color={Colors.textMuted} />
              <Text style={styles.encryptionText}>End-to-End Encrypted</Text>
            </View>
          </Animated.View>
        </BlurView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  card: {
    width: '85%',
    maxWidth: 400,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  glowOuter: {
    position: 'absolute',
    width: '110%',
    height: '110%',
    borderRadius: BorderRadius.xl,
    backgroundColor: Colors.primary,
  },
  iconContainer: {
    position: 'relative',
    marginBottom: Spacing.lg,
  },
  lockBackground: {
    position: 'absolute',
    width: 100,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    top: -26,
    left: -26,
  },
  lockCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 2,
    borderColor: Colors.primary + '40',
    borderStyle: 'dashed',
  },
  checkOverlay: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    backgroundColor: Colors.background,
    borderRadius: 14,
  },
  title: {
    ...Typography.h2,
    color: Colors.text,
    fontWeight: '700',
    marginBottom: Spacing.xs,
  },
  participant: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: '600',
    marginBottom: Spacing.lg,
  },
  message: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  progressContainer: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    backgroundColor: Colors.surfaceLight,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 3,
  },
  progressText: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontWeight: '600',
    minWidth: 40,
    textAlign: 'right',
  },
  stageIndicators: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  stageIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.surfaceLight,
  },
  stageIndicatorActive: {
    backgroundColor: Colors.primary,
  },
  stageIndicatorSecured: {
    backgroundColor: Colors.success,
  },
  encryptionInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  encryptionText: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
});
