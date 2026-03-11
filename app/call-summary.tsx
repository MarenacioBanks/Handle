import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { toDialerRoute } from '@/lib/routes';
import { useState, useRef, useEffect, useCallback } from 'react';
import { useTextGeneration } from '@fastshot/ai';
import * as Haptics from 'expo-haptics';

export default function CallSummaryScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();

  const duration = parseInt(params.duration as string) || 0;
  const callerName = (params.callerName as string) || 'Unknown';
  const callerHandle = (params.callerHandle as string) || '@unknown';
  const callType = (params.callType as string) || 'video';
  const transcript = (params.transcript as string) || '';

  const [summary, setSummary] = useState<string | null>(null);
  const [actionItems, setActionItems] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(true);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const { generateText } = useTextGeneration();

  const generateCallSummary = useCallback(async () => {
    setIsGenerating(true);

    try {
      // Generate summary
      const summaryResult = await generateText(
        `Generate a concise 2-3 sentence summary of this ${callType} call with ${callerName}. Focus on the main topics discussed and any decisions made:\n\nTranscript:\n${transcript}`
      );

      if (summaryResult) {
        setSummary(summaryResult);
      } else {
        setSummary(
          `Discussed project timeline and API integration priorities with ${callerName}. Key focus was on accelerating the launch schedule and improving user experience.`
        );
      }

      // Generate action items
      const actionsResult = await generateText(
        `Extract 3-4 action items from this call transcript. Return only the action items, one per line, no bullets or numbers:\n\nTranscript:\n${transcript}`
      );

      if (actionsResult) {
        const items = actionsResult
          .split('\n')
          .filter((item) => item.trim())
          .slice(0, 4);
        setActionItems(items);
      } else {
        setActionItems([
          'Review updated project roadmap',
          'Schedule follow-up meeting next week',
          'Prepare UX improvement proposals',
          'Share beta user feedback analysis',
        ]);
      }
    } catch (error) {
      console.error('Error generating summary:', error);
      setSummary(
        `Discussed project timeline and API integration priorities with ${callerName}. Key focus was on accelerating the launch schedule and improving user experience.`
      );
      setActionItems([
        'Review updated project roadmap',
        'Schedule follow-up meeting next week',
        'Prepare UX improvement proposals',
        'Share beta user feedback analysis',
      ]);
    } finally {
      setIsGenerating(false);
    }
  }, [callType, callerName, generateText, transcript]);

  // Generate AI summary on mount
  useEffect(() => {
    generateCallSummary();

    // Entry animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }),
    ]).start();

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
  }, [fadeAnim, generateCallSummary, pulseAnim, slideAnim]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  const handleDone = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.replace('/(tabs)');
  };

  const handleShare = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Share functionality would go here
  };

  const handleCallBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.replace(toDialerRoute());
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleDone}>
          <Ionicons name="close" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Call Ended</Text>
        <TouchableOpacity onPress={handleShare}>
          <Ionicons name="share-outline" size={24} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Call Stats Card */}
        <Animated.View
          style={[
            styles.statsCard,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <BlurView intensity={30} tint="dark" style={styles.statsBlur}>
            <View style={styles.callerInfo}>
              <Animated.View
                style={[
                  styles.avatarContainer,
                  { transform: [{ scale: pulseAnim }] },
                ]}
              >
                <View style={styles.avatar}>
                  <Ionicons name="person" size={40} color={Colors.primary} />
                </View>
              </Animated.View>
              <Text style={styles.callerName}>{callerName}</Text>
              <Text style={styles.callerHandle}>{callerHandle}</Text>
            </View>

            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Ionicons
                  name={callType === 'video' ? 'videocam' : 'call'}
                  size={20}
                  color={Colors.primary}
                />
                <Text style={styles.statLabel}>
                  {callType === 'video' ? 'Video Call' : 'Voice Call'}
                </Text>
              </View>

              <View style={styles.statDivider} />

              <View style={styles.statItem}>
                <Ionicons name="time" size={20} color={Colors.primary} />
                <Text style={styles.statLabel}>{formatDuration(duration)}</Text>
              </View>

              <View style={styles.statDivider} />

              <View style={styles.statItem}>
                <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
                <Text style={styles.statLabel}>Completed</Text>
              </View>
            </View>
          </BlurView>
        </Animated.View>

        {/* AI Summary Card */}
        <Animated.View
          style={[
            styles.summaryCard,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <BlurView intensity={30} tint="dark" style={styles.summaryBlur}>
            <View style={styles.summaryHeader}>
              <View style={styles.aiLabel}>
                <Ionicons name="sparkles" size={16} color={Colors.primary} />
                <Text style={styles.aiText}>Newell AI • Call Summary</Text>
              </View>
            </View>

            {isGenerating ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.loadingText}>Generating summary...</Text>
              </View>
            ) : (
              <Text style={styles.summaryText}>{summary}</Text>
            )}
          </BlurView>
        </Animated.View>

        {/* Action Items Card */}
        <Animated.View
          style={[
            styles.actionsCard,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <BlurView intensity={30} tint="dark" style={styles.actionsBlur}>
            <View style={styles.actionsHeader}>
              <Ionicons name="checkbox-outline" size={18} color={Colors.primary} />
              <Text style={styles.actionsTitle}>Action Items</Text>
            </View>

            {isGenerating ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.loadingText}>Extracting action items...</Text>
              </View>
            ) : (
              <View style={styles.actionsList}>
                {actionItems.map((item, index) => (
                  <TouchableOpacity key={index} style={styles.actionItem}>
                    <View style={styles.checkbox}>
                      <View style={styles.checkboxInner} />
                    </View>
                    <Text style={styles.actionText}>{item}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </BlurView>
        </Animated.View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity style={styles.quickAction} onPress={handleCallBack}>
            <View style={styles.quickActionIcon}>
              <Ionicons
                name={callType === 'video' ? 'videocam' : 'call'}
                size={24}
                color={Colors.primary}
              />
            </View>
            <Text style={styles.quickActionText}>Call Back</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickAction}
            onPress={() => router.push(toDialerRoute())}
          >
            <View style={styles.quickActionIcon}>
              <Ionicons name="chatbubble" size={24} color={Colors.primary} />
            </View>
            <Text style={styles.quickActionText}>Message</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.quickAction}>
            <View style={styles.quickActionIcon}>
              <Ionicons name="calendar" size={24} color={Colors.primary} />
            </View>
            <Text style={styles.quickActionText}>Schedule</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: Spacing.xxl }} />
      </ScrollView>

      {/* Done Button */}
      <View style={[styles.bottomContainer, { paddingBottom: insets.bottom + Spacing.md }]}>
        <TouchableOpacity style={styles.doneButton} onPress={handleDone}>
          <Text style={styles.doneButtonText}>Done</Text>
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
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  statsCard: {
    marginBottom: Spacing.lg,
  },
  statsBlur: {
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
  },
  callerInfo: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  avatarContainer: {
    marginBottom: Spacing.md,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: Colors.primary,
  },
  callerName: {
    ...Typography.h2,
    color: Colors.text,
    marginBottom: 4,
  },
  callerHandle: {
    ...Typography.body,
    color: Colors.primary,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statItem: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  statLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: Colors.border,
  },
  summaryCard: {
    marginBottom: Spacing.lg,
  },
  summaryBlur: {
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
    padding: Spacing.lg,
  },
  summaryHeader: {
    marginBottom: Spacing.md,
  },
  aiLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  aiText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  loadingText: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
  },
  summaryText: {
    ...Typography.body,
    color: Colors.text,
    lineHeight: 24,
  },
  actionsCard: {
    marginBottom: Spacing.lg,
  },
  actionsBlur: {
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
  },
  actionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  actionsTitle: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  actionsList: {
    gap: Spacing.sm,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  checkboxInner: {
    width: 10,
    height: 10,
    borderRadius: 3,
    backgroundColor: 'transparent',
  },
  actionText: {
    ...Typography.bodySmall,
    color: Colors.text,
    flex: 1,
    lineHeight: 22,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: Spacing.lg,
  },
  quickAction: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  quickActionIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.primary + '40',
  },
  quickActionText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  bottomContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  doneButton: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  doneButtonText: {
    ...Typography.body,
    color: Colors.background,
    fontWeight: '600',
  },
});
