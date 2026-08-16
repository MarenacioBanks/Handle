import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { toDialerRoute, toChatRoute } from '@/lib/routes';
import { useEffect, useRef, useState } from 'react';
import { useUser } from '@/hooks/useUser';
import { usePings } from '@/hooks/usePings';
import { useFeed } from '@/hooks/useFeed';
import { useChatThreads } from '@/hooks/useChatThreads';

export default function CommandCenter() {
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState('');
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const { user, isLoading: userLoading } = useUser();
  const userId = user?.id ?? '';

  const { pings, isLoading: pingsLoading } = usePings(userId);
  const { feedItems, isLoading: feedLoading } = useFeed(5);
  const { threads, isLoading: threadsLoading } = useChatThreads(userId);

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.1, duration: 1000, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ])
    ).start();
  }, [pulseAnim]);

  const latestPing = pings.length > 0 ? pings[0] : null;
  const unreadPings = pings.filter((p) => !p.read_at && p.to_user_id === userId).length;

  const filteredThreads = searchQuery
    ? threads.filter(
        (t) =>
          t.handle.toLowerCase().includes(searchQuery.toLowerCase()) ||
          t.lastMessage.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : threads.slice(0, 3);

  const filteredFeed = searchQuery
    ? feedItems.filter(
        (f) =>
          (f.user?.handle ?? '').toLowerCase().includes(searchQuery.toLowerCase()) ||
          f.content.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : feedItems.slice(0, 3);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Command Center</Text>
          {user && (
            <Text style={styles.subtitle}>@{user.handle}</Text>
          )}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
          <TouchableOpacity onPress={() => router.push(toDialerRoute())}>
            <Ionicons name="keypad-outline" size={22} color={Colors.text} />
          </TouchableOpacity>
          <TouchableOpacity>
            <View>
              <Ionicons name="notifications-outline" size={24} color={Colors.text} />
              {unreadPings > 0 && (
                <View style={styles.badgeDot}>
                  <Text style={styles.badgeDotText}>{unreadPings}</Text>
                </View>
              )}
            </View>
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

        {/* Latest Ping */}
        {(pingsLoading && !userId) ? null : latestPing ? (
          <BlurView intensity={20} tint="dark" style={styles.glassCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>LATEST PING</Text>
              <TouchableOpacity onPress={() => router.push('/(tabs)/ping')}>
                <Text style={styles.viewAllText}>View All</Text>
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
                  @{latestPing.from_user?.handle ?? 'unknown'}
                </Text>
                <Text style={styles.pingMessage} numberOfLines={1}>{latestPing.message}</Text>
              </View>
              <View style={styles.quickReply}>
                <Text style={styles.quickReplyText}>Open</Text>
              </View>
            </TouchableOpacity>
          </BlurView>
        ) : userId && !pingsLoading ? (
          <BlurView intensity={20} tint="dark" style={styles.glassCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>LATEST PING</Text>
            </View>
            <Text style={styles.emptyText}>No pings yet</Text>
          </BlurView>
        ) : null}

        {/* Recent Conversations */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>RECENT CHATS</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/chats')}>
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>

          {!userId ? (
            <Text style={styles.emptyText}>Sign in to see conversations</Text>
          ) : threadsLoading ? (
            <ActivityIndicator size="small" color={Colors.primary} style={{ paddingVertical: Spacing.md }} />
          ) : filteredThreads.length === 0 ? (
            <Text style={styles.emptyText}>No conversations yet</Text>
          ) : (
            filteredThreads.map((thread) => (
              <TouchableOpacity
                key={thread.userId}
                style={styles.activityItem}
                onPress={() => router.push(toChatRoute({ handle: thread.handle, userId: thread.userId }))}
              >
                <View style={styles.activityIcon}>
                  <Ionicons name="chatbubble" size={20} color={Colors.primary} />
                </View>
                <View style={styles.activityContent}>
                  <Text style={styles.activityHandle}>@{thread.handle}</Text>
                  <Text style={styles.activityText} numberOfLines={1}>{thread.lastMessage}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.activityTime}>
                    {thread.timestamp.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                  </Text>
                  {thread.unread > 0 && (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadText}>{thread.unread}</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            ))
          )}
        </BlurView>

        {/* Email */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>EMAIL</Text>
            <TouchableOpacity onPress={() => router.push('/inbox')}>
              <Text style={styles.viewAllText}>Open Inbox</Text>
            </TouchableOpacity>
          </View>
          {user?.email_alias ? (
            <TouchableOpacity
              style={styles.activityItem}
              onPress={() => router.push('/inbox')}
            >
              <View style={styles.activityIcon}>
                <Ionicons name="mail" size={20} color={Colors.primary} />
              </View>
              <View style={styles.activityContent}>
                <Text style={styles.activityHandle}>{user.email_alias}</Text>
                <Text style={styles.activityText}>Tap to view your inbox</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
            </TouchableOpacity>
          ) : (
            <View style={{ paddingVertical: Spacing.md, alignItems: 'center' }}>
              <Text style={styles.emptyText}>Claim a handle to get your email address</Text>
            </View>
          )}
        </BlurView>

        {/* Handle Stream */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>HANDLE STREAM</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/feed')}>
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>

          {feedLoading ? (
            <ActivityIndicator size="small" color={Colors.primary} style={{ paddingVertical: Spacing.md }} />
          ) : filteredFeed.length === 0 ? (
            <Text style={styles.emptyText}>No posts yet</Text>
          ) : (
            filteredFeed.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.feedItem}
                onPress={() => router.push(`/post/${item.id}`)}
              >
                <View style={styles.feedAvatar}>
                  <Ionicons name="person" size={20} color={Colors.primary} />
                </View>
                <View style={styles.feedContent}>
                  <Text style={styles.feedHandle}>@{item.user?.handle ?? 'unknown'}</Text>
                  <Text style={styles.feedText} numberOfLines={2}>{item.content}</Text>
                </View>
              </TouchableOpacity>
            ))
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
  subtitle: {
    ...Typography.caption,
    color: Colors.primary,
    marginTop: 2,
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
  viewAllText: {
    ...Typography.bodySmall,
    color: Colors.primary,
    fontWeight: '600',
  },
  badgeDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeDotText: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.background,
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
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  activityIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
  unreadBadge: {
    marginTop: 4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  unreadText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.background,
  },
  unsupportedBox: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
    gap: Spacing.xs,
  },
  unsupportedTitle: {
    ...Typography.body,
    color: Colors.textMuted,
    fontWeight: '600',
    marginTop: Spacing.xs,
  },
  unsupportedBody: {
    ...Typography.caption,
    color: Colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: Spacing.md,
  },
  feedItem: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
  },
  feedAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
    marginBottom: 2,
  },
  feedText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  emptyText: {
    ...Typography.caption,
    color: Colors.textMuted,
    textAlign: 'center',
    paddingVertical: Spacing.md,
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
