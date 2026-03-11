import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  Modal,
  ScrollView,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useState, useRef, useEffect } from 'react';
import * as Haptics from 'expo-haptics';
import { useTextGeneration } from '@fastshot/ai';

interface SignalInterferenceProps {
  visible: boolean;
  errorType: 'network' | 'encryption' | 'sync' | 'authentication' | 'unknown';
  errorMessage: string;
  onDismiss: () => void;
  onRetry?: () => void;
}

export function SignalInterference({
  visible,
  errorType,
  errorMessage,
  onDismiss,
  onRetry,
}: SignalInterferenceProps) {
  const [showTroubleshooter, setShowTroubleshooter] = useState(false);
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [isGeneratingAdvice, setIsGeneratingAdvice] = useState(false);

  const glitchAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const scanLineAnim = useRef(new Animated.Value(0)).current;
  const staticAnim = useRef(new Animated.Value(0)).current;

  const { generateText } = useTextGeneration();

  useEffect(() => {
    if (visible) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

      // Glitch animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(glitchAnim, {
            toValue: 1,
            duration: 100,
            useNativeDriver: true,
          }),
          Animated.timing(glitchAnim, {
            toValue: 0,
            duration: 200,
            useNativeDriver: true,
          }),
          Animated.timing(glitchAnim, {
            toValue: 1,
            duration: 100,
            useNativeDriver: true,
          }),
          Animated.timing(glitchAnim, {
            toValue: 0,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // Pulse animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.1,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // Scan line animation
      Animated.loop(
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        })
      ).start();

      // Static noise animation
      Animated.loop(
        Animated.timing(staticAnim, {
          toValue: 1,
          duration: 50,
          useNativeDriver: true,
        })
      ).start();
    }
  }, [glitchAnim, pulseAnim, scanLineAnim, staticAnim, visible]);

  const getErrorIcon = () => {
    switch (errorType) {
      case 'network':
        return 'wifi-outline';
      case 'encryption':
        return 'lock-closed-outline';
      case 'sync':
        return 'sync-outline';
      case 'authentication':
        return 'key-outline';
      default:
        return 'warning-outline';
    }
  };

  const getErrorTitle = () => {
    switch (errorType) {
      case 'network':
        return 'SIGNAL LOST';
      case 'encryption':
        return 'ENCRYPTION BREACH';
      case 'sync':
        return 'SYNC FAILURE';
      case 'authentication':
        return 'AUTH DENIED';
      default:
        return 'SYSTEM ERROR';
    }
  };

  const getErrorSubtitle = () => {
    switch (errorType) {
      case 'network':
        return 'Connection to tactical servers interrupted';
      case 'encryption':
        return 'Secure channel compromise detected';
      case 'sync':
        return 'Data synchronization protocol failed';
      case 'authentication':
        return 'Credentials verification unsuccessful';
      default:
        return 'Unknown interference pattern detected';
    }
  };

  const generateAITroubleshooter = async () => {
    setShowTroubleshooter(true);
    setIsGeneratingAdvice(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const prompt = `You are a tactical AI troubleshooter for a secure communication app called Handle.

Error Type: ${errorType}
Error Message: ${errorMessage}

Provide 3 specific, actionable troubleshooting steps in a tactical, military-style tone. Each step should be:
1. Clear and concise (1-2 sentences)
2. Technically accurate
3. Presented with tactical terminology

Format: Return only the steps as a numbered list without additional explanation.`;

      const result = await generateText(prompt, {
        temperature: 0.7,
      });

      const advice = result || 'Unable to generate tactical advice. Contact mission control.';
      setAiAdvice(advice);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error('Failed to generate AI advice:', error);
      setAiAdvice('AI Troubleshooter temporarily offline. Attempt manual diagnostics or contact support.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsGeneratingAdvice(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.container}>
        <BlurView intensity={60} tint="dark" style={styles.blur}>
          {/* Glitch effect overlay */}
          <Animated.View
            style={[
              styles.glitchOverlay,
              {
                opacity: glitchAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 0.15],
                }),
                transform: [
                  {
                    translateX: glitchAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, 5],
                    }),
                  },
                ],
              },
            ]}
          />

          {/* Scan lines */}
          <Animated.View
            style={[
              styles.scanLine,
              {
                transform: [
                  {
                    translateY: scanLineAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-100, 800],
                    }),
                  },
                ],
                opacity: 0.3,
              },
            ]}
          />

          {/* Main content */}
          <View style={styles.content}>
            <Animated.View
              style={[
                styles.iconContainer,
                { transform: [{ scale: pulseAnim }] },
              ]}
            >
              <View style={styles.iconBorder}>
                <Ionicons name={getErrorIcon() as any} size={64} color={Colors.error} />
              </View>
            </Animated.View>

            <Text style={styles.errorTitle}>{getErrorTitle()}</Text>
            <Text style={styles.errorSubtitle}>{getErrorSubtitle()}</Text>

            <View style={styles.errorDetails}>
              <Text style={styles.errorMessage}>{errorMessage}</Text>
            </View>

            {/* Action buttons */}
            <View style={styles.actions}>
              {onRetry && (
                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    onRetry();
                  }}
                >
                  <Ionicons name="refresh" size={20} color={Colors.background} />
                  <Text style={styles.primaryButtonText}>RETRY CONNECTION</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={generateAITroubleshooter}
              >
                <Ionicons name="sparkles" size={20} color={Colors.primary} />
                <Text style={styles.secondaryButtonText}>AI TROUBLESHOOTER</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.tertiaryButton}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  onDismiss();
                }}
              >
                <Text style={styles.tertiaryButtonText}>DISMISS</Text>
              </TouchableOpacity>
            </View>
          </View>
        </BlurView>

        {/* AI Troubleshooter Modal */}
        <Modal
          visible={showTroubleshooter}
          transparent
          animationType="slide"
          onRequestClose={() => setShowTroubleshooter(false)}
        >
          <View style={styles.troubleshooterContainer}>
            <BlurView intensity={80} tint="dark" style={styles.troubleshooterBlur}>
              <View style={styles.troubleshooterHeader}>
                <View style={styles.troubleshooterTitleRow}>
                  <Ionicons name="sparkles" size={24} color={Colors.primary} />
                  <Text style={styles.troubleshooterTitle}>AI TROUBLESHOOTER</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setShowTroubleshooter(false)}
                  style={styles.closeButton}
                >
                  <Ionicons name="close" size={28} color={Colors.text} />
                </TouchableOpacity>
              </View>

              <ScrollView
                style={styles.troubleshooterContent}
                contentContainerStyle={styles.troubleshooterContentContainer}
              >
                <View style={styles.diagnosticBanner}>
                  <Ionicons name="information-circle" size={20} color={Colors.primary} />
                  <Text style={styles.diagnosticText}>
                    Running tactical diagnostics...
                  </Text>
                </View>

                {isGeneratingAdvice ? (
                  <View style={styles.loadingContainer}>
                    <Animated.View style={{ opacity: pulseAnim }}>
                      <Ionicons name="hardware-chip" size={48} color={Colors.primary} />
                    </Animated.View>
                    <Text style={styles.loadingText}>Analyzing interference pattern...</Text>
                  </View>
                ) : aiAdvice ? (
                  <View style={styles.adviceContainer}>
                    <Text style={styles.adviceLabel}>TACTICAL RESOLUTION PROTOCOL:</Text>
                    <Text style={styles.adviceText}>{aiAdvice}</Text>
                  </View>
                ) : null}

                <View style={styles.troubleshooterActions}>
                  <TouchableOpacity
                    style={styles.supportButton}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      // Navigate to support
                    }}
                  >
                    <Ionicons name="headset" size={20} color={Colors.securityGreen} />
                    <Text style={styles.supportButtonText}>CONTACT @SUPPORT</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </BlurView>
          </View>
        </Modal>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  blur: {
    flex: 1,
    backgroundColor: Colors.background + 'E6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  glitchOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.error,
  },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: Colors.error,
    shadowColor: Colors.error,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 8,
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    maxWidth: 400,
  },
  iconContainer: {
    marginBottom: Spacing.lg,
  },
  iconBorder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: Colors.error,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.error + '10',
  },
  errorTitle: {
    ...Typography.h2,
    color: Colors.error,
    fontWeight: '700',
    letterSpacing: 2,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  errorSubtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  errorDetails: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.error + '40',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.xl,
    width: '100%',
  },
  errorMessage: {
    ...Typography.bodySmall,
    color: Colors.text,
    fontFamily: 'monospace',
  },
  actions: {
    width: '100%',
    gap: Spacing.md,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.error,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  primaryButtonText: {
    ...Typography.body,
    color: Colors.background,
    fontWeight: '700',
    letterSpacing: 1,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary + '20',
    borderWidth: 1,
    borderColor: Colors.primary + '40',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  secondaryButtonText: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 1,
  },
  tertiaryButton: {
    alignItems: 'center',
    padding: Spacing.sm,
  },
  tertiaryButtonText: {
    ...Typography.bodySmall,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  troubleshooterContainer: {
    flex: 1,
  },
  troubleshooterBlur: {
    flex: 1,
    backgroundColor: Colors.background + 'F5',
  },
  troubleshooterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xxl,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  troubleshooterTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  troubleshooterTitle: {
    ...Typography.h3,
    color: Colors.text,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  closeButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  troubleshooterContent: {
    flex: 1,
  },
  troubleshooterContentContainer: {
    padding: Spacing.lg,
  },
  diagnosticBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary + '20',
    borderWidth: 1,
    borderColor: Colors.primary + '40',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.lg,
  },
  diagnosticText: {
    ...Typography.bodySmall,
    color: Colors.primary,
    fontWeight: '600',
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
  },
  loadingText: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: Spacing.md,
  },
  adviceContainer: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.securityGreen + '40',
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  adviceLabel: {
    ...Typography.caption,
    color: Colors.securityGreen,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginBottom: Spacing.md,
  },
  adviceText: {
    ...Typography.body,
    color: Colors.text,
    lineHeight: 24,
  },
  troubleshooterActions: {
    gap: Spacing.md,
  },
  supportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.securityGreen + '20',
    borderWidth: 1,
    borderColor: Colors.securityGreen + '40',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  supportButtonText: {
    ...Typography.body,
    color: Colors.securityGreen,
    fontWeight: '700',
    letterSpacing: 1,
  },
});
