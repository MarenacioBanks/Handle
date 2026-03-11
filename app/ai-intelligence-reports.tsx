import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { safeBack } from '@/lib/routes';
import { useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { useTextGeneration } from '@fastshot/ai';
import { LinearGradient } from 'expo-linear-gradient';

// const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface WeeklyReport {
  id: string;
  weekEnding: Date;
  stats: {
    totalPings: number;
    filtered: number;
    responded: number;
    averageResponseTime: string;
  };
  insights: string[];
  recommendations: string[];
  topContacts: { handle: string; count: number }[];
}

interface OptimizationSuggestion {
  id: string;
  title: string;
  description: string;
  impact: 'high' | 'medium' | 'low';
  category: 'routing' | 'privacy' | 'productivity';
}

const MOCK_REPORT: WeeklyReport = {
  id: '1',
  weekEnding: new Date(),
  stats: {
    totalPings: 247,
    filtered: 153,
    responded: 89,
    averageResponseTime: '2.3 hrs',
  },
  insights: [
    'Your response time improved by 35% this week',
    'Most communications happen between 2-4 PM',
    '62% of filtered pings were promotional content',
    'VIP contacts received 100% response rate',
  ],
  recommendations: [
    'Consider enabling DND mode during peak work hours (2-4 PM)',
    'Your ghost mode usage increased productivity by 18%',
    'Business persona is most active on weekdays',
  ],
  topContacts: [
    { handle: '@SarahJ', count: 23 },
    { handle: '@DevMike', count: 18 },
    { handle: '@DesignTeam', count: 15 },
  ],
};

const OPTIMIZATION_SUGGESTIONS: OptimizationSuggestion[] = [
  {
    id: '1',
    title: 'Auto-DND During Meetings',
    description: 'Enable ghost mode automatically when calendar shows busy status',
    impact: 'high',
    category: 'productivity',
  },
  {
    id: '2',
    title: 'Smart Contact Grouping',
    description: 'Create VIP group for your top 5 most frequent contacts',
    impact: 'medium',
    category: 'routing',
  },
  {
    id: '3',
    title: 'Anonymous Routing for Unknown',
    description: 'Automatically mask identity when replying to first-time contacts',
    impact: 'medium',
    category: 'privacy',
  },
  {
    id: '4',
    title: 'Business Hours Auto-Switch',
    description: 'Automatically switch to Business persona during work hours',
    impact: 'high',
    category: 'productivity',
  },
];

export default function AIIntelligenceReports() {
  const insets = useSafeAreaInsets();
  const [report] = useState(MOCK_REPORT);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedSuggestion, setSelectedSuggestion] = useState<string | null>(null);

  // Animation refs
  const scanLineAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0.5)).current;
  const dataFlowAnim = useRef(new Animated.Value(0)).current;

  const { generateText } = useTextGeneration();

  useEffect(() => {
    // Scan line animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 3000,
          useNativeDriver: true,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0.5,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Data flow animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(dataFlowAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(dataFlowAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [dataFlowAnim, glowAnim, scanLineAnim]);

  const handleGenerateNewInsights = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsGenerating(true);

    try {
      const prompt = `Based on the following communication data, generate 3 personalized insights:
      - Total pings: ${report.stats.totalPings}
      - Filtered: ${report.stats.filtered}
      - Response rate: ${Math.round((report.stats.responded / report.stats.totalPings) * 100)}%

      Keep insights brief and actionable.`;

      await generateText(prompt);

      // In a real app, parse AI response and update insights
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error('Error generating insights:', error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApplySuggestion = (suggestionId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSelectedSuggestion(suggestionId);
    // Navigate to appropriate settings screen
    setTimeout(() => {
      router.push('/smart-routing');
    }, 500);
  };

  const getImpactColor = (impact: string) => {
    switch (impact) {
      case 'high':
        return Colors.securityGreen;
      case 'medium':
        return Colors.warningAmber;
      case 'low':
        return Colors.primary;
      default:
        return Colors.textMuted;
    }
  };

  const getCategoryIcon = (category: string): keyof typeof Ionicons.glyphMap => {
    switch (category) {
      case 'routing':
        return 'git-branch';
      case 'privacy':
        return 'shield-checkmark';
      case 'productivity':
        return 'trending-up';
      default:
        return 'information-circle';
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Scan line effect */}
      <Animated.View
        style={[
          styles.scanLine,
          {
            transform: [
              {
                translateY: scanLineAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-100, 900],
                }),
              },
            ],
            opacity: scanLineAnim.interpolate({
              inputRange: [0, 0.1, 0.9, 1],
              outputRange: [0, 0.4, 0.4, 0],
            }),
          },
        ]}
      />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => safeBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>AI Intelligence</Text>
          <Text style={styles.subtitle}>Weekly Reports</Text>
        </View>
        <TouchableOpacity onPress={handleGenerateNewInsights} style={styles.refreshButton}>
          <Animated.View
            style={[
              styles.refreshIcon,
              isGenerating && {
                transform: [
                  {
                    rotate: dataFlowAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0deg', '360deg'],
                    }),
                  },
                ],
              },
            ]}
          >
            <Ionicons name="sparkles" size={24} color={Colors.primary} />
          </Animated.View>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Week Summary */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="calendar" size={16} color={Colors.primary} />
              <Text style={styles.cardTitle}>THIS WEEK</Text>
            </View>
            <Text style={styles.dateText}>
              {report.weekEnding.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </Text>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <LinearGradient
                colors={[Colors.primary + '30', Colors.primary + '10']}
                style={styles.statGradient}
              >
                <Ionicons name="notifications" size={32} color={Colors.primary} />
                <Text style={styles.statValue}>{report.stats.totalPings}</Text>
                <Text style={styles.statLabel}>Total Pings</Text>
              </LinearGradient>
            </View>

            <View style={styles.statCard}>
              <LinearGradient
                colors={[Colors.warningAmber + '30', Colors.warningAmber + '10']}
                style={styles.statGradient}
              >
                <Ionicons name="funnel" size={32} color={Colors.warningAmber} />
                <Text style={[styles.statValue, { color: Colors.warningAmber }]}>
                  {report.stats.filtered}
                </Text>
                <Text style={styles.statLabel}>Filtered</Text>
              </LinearGradient>
            </View>

            <View style={styles.statCard}>
              <LinearGradient
                colors={[Colors.securityGreen + '30', Colors.securityGreen + '10']}
                style={styles.statGradient}
              >
                <Ionicons name="checkmark-circle" size={32} color={Colors.securityGreen} />
                <Text style={[styles.statValue, { color: Colors.securityGreen }]}>
                  {report.stats.responded}
                </Text>
                <Text style={styles.statLabel}>Responded</Text>
              </LinearGradient>
            </View>

            <View style={styles.statCard}>
              <LinearGradient
                colors={[Colors.primary + '30', Colors.primary + '10']}
                style={styles.statGradient}
              >
                <Ionicons name="time" size={32} color={Colors.primary} />
                <Text style={styles.statValue}>{report.stats.averageResponseTime}</Text>
                <Text style={styles.statLabel}>Avg Response</Text>
              </LinearGradient>
            </View>
          </View>
        </BlurView>

        {/* AI Insights */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="bulb" size={16} color={Colors.securityGreen} />
              <Text style={[styles.cardTitle, { color: Colors.securityGreen }]}>AI INSIGHTS</Text>
            </View>
          </View>

          <View style={styles.insightsList}>
            {report.insights.map((insight, index) => (
              <View key={index} style={styles.insightItem}>
                <Animated.View
                  style={[
                    styles.insightDot,
                    { opacity: glowAnim, backgroundColor: Colors.securityGreen },
                  ]}
                />
                <Text style={styles.insightText}>{insight}</Text>
              </View>
            ))}
          </View>
        </BlurView>

        {/* AI Recommendations */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="compass" size={16} color={Colors.primary} />
              <Text style={styles.cardTitle}>RECOMMENDATIONS</Text>
            </View>
          </View>

          <View style={styles.recommendationsList}>
            {report.recommendations.map((recommendation, index) => (
              <BlurView key={index} intensity={10} tint="dark" style={styles.recommendationItem}>
                <Ionicons name="arrow-forward-circle" size={20} color={Colors.primary} />
                <Text style={styles.recommendationText}>{recommendation}</Text>
              </BlurView>
            ))}
          </View>
        </BlurView>

        {/* Top Contacts */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="people" size={16} color={Colors.primary} />
              <Text style={styles.cardTitle}>TOP CONTACTS</Text>
            </View>
          </View>

          <View style={styles.contactsList}>
            {report.topContacts.map((contact, index) => (
              <View key={index} style={styles.contactItem}>
                <View style={styles.contactRank}>
                  <Text style={styles.contactRankText}>{index + 1}</Text>
                </View>
                <View style={styles.contactAvatar}>
                  <Text style={styles.contactAvatarText}>
                    {contact.handle.substring(1, 3).toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.contactHandle}>{contact.handle}</Text>
                <View style={styles.contactBadge}>
                  <Text style={styles.contactCount}>{contact.count}</Text>
                  <Text style={styles.contactCountLabel}>pings</Text>
                </View>
              </View>
            ))}
          </View>
        </BlurView>

        {/* Optimization Suggestions */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="rocket" size={16} color={Colors.warningAmber} />
              <Text style={[styles.cardTitle, { color: Colors.warningAmber }]}>
                OPTIMIZE ROUTING
              </Text>
            </View>
          </View>

          <View style={styles.suggestionsList}>
            {OPTIMIZATION_SUGGESTIONS.map((suggestion) => (
              <TouchableOpacity
                key={suggestion.id}
                style={[
                  styles.suggestionItem,
                  selectedSuggestion === suggestion.id && styles.suggestionItemSelected,
                ]}
                onPress={() => handleApplySuggestion(suggestion.id)}
              >
                <View style={styles.suggestionLeft}>
                  <View
                    style={[
                      styles.suggestionIcon,
                      { backgroundColor: getImpactColor(suggestion.impact) + '20' },
                    ]}
                  >
                    <Ionicons
                      name={getCategoryIcon(suggestion.category)}
                      size={20}
                      color={getImpactColor(suggestion.impact)}
                    />
                  </View>
                  <View style={styles.suggestionContent}>
                    <Text style={styles.suggestionTitle}>{suggestion.title}</Text>
                    <Text style={styles.suggestionDescription}>{suggestion.description}</Text>
                    <View
                      style={[
                        styles.impactBadge,
                        { backgroundColor: getImpactColor(suggestion.impact) + '20' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.impactText,
                          { color: getImpactColor(suggestion.impact) },
                        ]}
                      >
                        {suggestion.impact.toUpperCase()} IMPACT
                      </Text>
                    </View>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
        </BlurView>

        <View style={{ height: Spacing.xxl }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 15,
    zIndex: 100,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleContainer: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    ...Typography.h2,
    color: Colors.text,
    fontSize: 20,
    marginBottom: -4,
  },
  subtitle: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  refreshButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  refreshIcon: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  glassCard: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    padding: Spacing.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  cardTitle: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  dateText: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  statCard: {
    flex: 1,
    minWidth: '47%',
    aspectRatio: 1,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
  },
  statGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.xs,
    padding: Spacing.md,
  },
  statValue: {
    ...Typography.h1,
    color: Colors.primary,
    fontSize: 28,
  },
  statLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  insightsList: {
    gap: Spacing.md,
  },
  insightItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  insightDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  insightText: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
    lineHeight: 22,
  },
  recommendationsList: {
    gap: Spacing.sm,
  },
  recommendationItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.surface + '60',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  recommendationText: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    flex: 1,
    lineHeight: 20,
  },
  contactsList: {
    gap: Spacing.sm,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    gap: Spacing.md,
  },
  contactRank: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  contactRankText: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: '700',
  },
  contactAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  contactAvatarText: {
    ...Typography.bodySmall,
    color: Colors.primary,
    fontWeight: '700',
  },
  contactHandle: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    flex: 1,
  },
  contactBadge: {
    alignItems: 'flex-end',
  },
  contactCount: {
    ...Typography.body,
    color: Colors.securityGreen,
    fontWeight: '700',
  },
  contactCountLabel: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  suggestionsList: {
    gap: Spacing.sm,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  suggestionItemSelected: {
    borderColor: Colors.primary,
    borderWidth: 2,
  },
  suggestionLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    flex: 1,
  },
  suggestionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  suggestionContent: {
    flex: 1,
    gap: 4,
  },
  suggestionTitle: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  suggestionDescription: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  impactBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    marginTop: 4,
  },
  impactText: {
    ...Typography.caption,
    fontWeight: '700',
    fontSize: 9,
  },
});
