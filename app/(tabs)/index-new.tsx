import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { toDialerRoute } from '@/lib/routes';
import { useEffect, useRef, useState } from 'react';
import { usePings } from '@/hooks/usePings';
import { useFeed } from '@/hooks/useFeed';
import { EmailSummaryCard } from '@/components/EmailSummaryCard';

// Mock data for when Supabase is not connected
const MOCK_EMAILS = [
  {
    id: '1',
    subject: 'Q3 Strategy Call Notes',
    sender: 'Client Meeting',
    content:
      'Meeting notes from the Q3 strategy call. Discussed revenue projections, new feature roadmap, and team expansion plans. Key action items assigned.',
    time: '9:00 AM',
  },
  {
    id: '2',
    subject: 'Design System Update',
    sender: 'sarah@design.com',
    content:
      'Updated the design system with new components and color palette. Please review the changes and provide feedback by end of week.',
    time: 'Yesterday',
  },
];

export default function CommandCenter() {
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState('');
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // TODO: Get actual user ID from auth context once Supabase is connected
  const userId = 'temp-user-id';

  // Use real-time hooks (they will handle errors gracefully)
  const { pings } = usePings(userId);
  const { feedItems, isLoading: feedLoading } = useFeed(5);

  useEffect(() => {
    // Pulse animation for active avatar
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
  }, [pulseAnim]);

  // Get latest ping
  const latestPing = pings.length > 0 ? pings[0] : null;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Command Center</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
          <TouchableOpacity onPress={() => router.push(toDialerRoute())}>
            <Ionicons name="keypad-outline" size={22} color={Colors.text} />
          </TouchableOpacity>
          <TouchableOpacity>
            <Ionicons name="notifications-outline" size={24} color={Colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Global Search */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={Colors.textMuted} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search @Handles, Messages, Feeds..."
          placeholderTextColor={Colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Latest Ping - Real-time */}
        {latestPing && (
          <BlurView intensity={20} tint="dark" style={styles.glassCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>LATEST PING</Text>
              <TouchableOpacity>
                <Ionicons name="ellipsis-horizontal" size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={styles.pingContent}
              onPress={() => router.push(`/ping/${latestPing.id}`)}
            >
              <View style={styles.avatarContainer}>
                <Animated.View style={[styles.avatarPulse, { transform: [{ scale: pulseAnim }] }]} />
                <View style={styles.avatar}>
                  <Ionicons name="person" size={24} color={Colors.primary} />
                </View>
              </View>
              <View style={styles.pingInfo}>
                <Text style={styles.handleText}>
                  @{latestPing.from_user?.handle || 'Unknown'}
                </Text>
                <Text style={styles.pingMessage}>{latestPing.message}</Text>
              </View>
              <TouchableOpacity style={styles.quickReply}>
                <Text style={styles.quickReplyText}>Quick Reply</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          </BlurView>
        )}

        {/* Email Activity with AI Summaries */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>EMAIL ACTIVITY</Text>
            <View style={styles.aiIndicator}>
              <Ionicons name="sparkles" size={14} color={Colors.primary} />
              <Text style={styles.aiText}>AI TL;DR</Text>
            </View>
          </View>

          {MOCK_EMAILS.map((email) => (
            <EmailSummaryCard
              key={email.id}
              emailId={email.id}
              subject={email.subject}
              sender={email.sender}
              content={email.content}
              time={email.time}
              onPress={() => router.push(`/email/${email.id}`)}
            />
          ))}
        </BlurView>

        {/* Recent Activity */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>RECENT ACTIVITY</Text>
          </View>

          <TouchableOpacity style={styles.activityItem} onPress={() => router.push(toDialerRoute())}>
            <View style={styles.activityIcon}>
              <Ionicons name="chatbubble" size={20} color={Colors.primary} />
            </View>
            <View style={styles.activityContent}>
              <Text style={styles.activityHandle}>@AlexM</Text>
              <Text style={styles.activityText}>Did you see the new design mockups?</Text>
            </View>
            <Text style={styles.activityTime}>Yesterday</Text>
          </TouchableOpacity>
        </BlurView>

        {/* Handle Stream - Real-time Feed */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>HANDLE STREAM</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/feed')}>
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>

          {feedLoading ? (
            <Text style={styles.loadingText}>Loading feed...</Text>
          ) : feedItems.length > 0 ? (
            feedItems.slice(0, 3).map((item) => (
              <View key={item.id} style={styles.feedItem}>
                <View style={styles.feedAvatar}>
                  <Ionicons name="person" size={20} color={Colors.primary} />
                </View>
                <View style={styles.feedContent}>
                  <Text style={styles.feedHandle}>@{item.user?.handle || 'Unknown'}</Text>
                  <Text style={styles.feedText}>{item.content}</Text>
                </View>
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>No feed items yet</Text>
          )}
        </BlurView>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.quickActionButton}
            onPress={() => router.push(toDialerRoute())}
          >
            <Ionicons name="chatbubbles-outline" size={24} color={Colors.primary} />
            <Text style={styles.quickActionText}>New Chat</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionButton}
            onPress={() => router.push(toDialerRoute())}
          >
            <Ionicons name="call-outline" size={24} color={Colors.primary} />
            <Text style={styles.quickActionText}>Voice Call</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionButton}
            onPress={() => router.push(toDialerRoute())}
          >
            <Ionicons name="videocam-outline" size={24} color={Colors.primary} />
            <Text style={styles.quickActionText}>Video Call</Text>
          </TouchableOpacity>
        </View>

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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  title: {
    ...Typography.h1,
    color: Colors.text,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchIcon: {
    marginRight: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    height: 48,
    color: Colors.text,
    ...Typography.body,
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
  cardTitle: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  aiIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(6, 182, 212, 0.1)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    gap: 4,
  },
  aiText: {
    ...Typography.caption,
    color: Colors.primary,
    fontSize: 10,
    fontWeight: '700',
  },
  pingContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: Spacing.md,
  },
  avatarPulse: {
    position: 'absolute',
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: Colors.primary,
    opacity: 0.2,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  pingInfo: {
    flex: 1,
  },
  handleText: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 2,
  },
  pingMessage: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
  },
  quickReply: {
    backgroundColor: Colors.surfaceLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
  },
  quickReplyText: {
    ...Typography.bodySmall,
    color: Colors.primary,
    fontWeight: '600',
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  activityContent: {
    flex: 1,
  },
  activityHandle: {
    ...Typography.bodySmall,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 2,
  },
  activityText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  activityTime: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  viewAllText: {
    ...Typography.bodySmall,
    color: Colors.primary,
    fontWeight: '600',
  },
  feedItem: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
  },
  feedAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  feedContent: {
    flex: 1,
  },
  feedHandle: {
    ...Typography.bodySmall,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 4,
  },
  feedText: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  loadingText: {
    ...Typography.caption,
    color: Colors.textMuted,
    textAlign: 'center',
    paddingVertical: Spacing.lg,
  },
  emptyText: {
    ...Typography.caption,
    color: Colors.textMuted,
    textAlign: 'center',
    paddingVertical: Spacing.lg,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.md,
  },
  quickActionButton: {
    alignItems: 'center',
    padding: Spacing.md,
  },
  quickActionText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
});
