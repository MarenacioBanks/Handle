import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { safeBack } from '@/lib/routes';
import { useUser } from '@/hooks/useUser';
import { useMailbox, type MailThread } from '@/hooks/useMailbox';

type FilterKey = 'all' | 'inbox' | 'sent' | 'starred' | 'unread';

const FILTERS: { key: FilterKey; label: string; icon: string }[] = [
  { key: 'all', label: 'All', icon: 'mail-outline' },
  { key: 'inbox', label: 'Inbox', icon: 'arrow-down-outline' },
  { key: 'sent', label: 'Sent', icon: 'arrow-up-outline' },
  { key: 'unread', label: 'Unread', icon: 'eye-off-outline' },
  { key: 'starred', label: 'Starred', icon: 'star-outline' },
];

export default function InboxScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useUser();
  const [filter, setFilter] = useState<FilterKey>('all');
  const { threads, isLoading, error, refresh } = useMailbox(user?.id, filter);

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffDays === 1) {
      return 'Yesterday';
    } else if (diffDays < 7) {
      return date.toLocaleDateString([], { weekday: 'short' });
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const getAvatarColor = (address: string) => {
    const hash = address.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
    const colors = [Colors.primary, '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4'];
    return colors[hash % colors.length];
  };

  const renderThread = ({ item }: { item: MailThread }) => {
    const isUnread = item.unread_count > 0;
    const lastMsg = item.last_message;
    const sender = lastMsg.direction === 'outbound'
      ? `To: ${lastMsg.to_address}`
      : (lastMsg.from_name ?? lastMsg.from_address);

    return (
      <TouchableOpacity
        style={[styles.threadRow, isUnread && styles.threadRowUnread]}
        onPress={() => router.push({
          pathname: '/email/[id]',
          params: { id: item.thread_id },
        })}
      >
        <View style={[styles.avatar, { backgroundColor: getAvatarColor(lastMsg.from_address) }]}>
          <Text style={styles.avatarText}>
            {(lastMsg.from_name ?? lastMsg.from_address)[0]?.toUpperCase()}
          </Text>
        </View>

        <View style={styles.threadContent}>
          <View style={styles.threadTopRow}>
            <Text
              style={[styles.threadSender, isUnread && styles.threadSenderUnread]}
              numberOfLines={1}
            >
              {sender}
            </Text>
            <Text style={styles.threadTime}>{formatTime(lastMsg.sent_at)}</Text>
          </View>
          <Text
            style={[styles.threadSubject, isUnread && styles.threadSubjectUnread]}
            numberOfLines={1}
          >
            {item.subject}
          </Text>
          <Text style={styles.threadPreview} numberOfLines={1}>
            {lastMsg.body_text ?? '(no content)'}
          </Text>
        </View>

        {isUnread && (
          <View style={styles.unreadDot}>
            <Text style={styles.unreadCount}>{item.unread_count}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => safeBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Email</Text>
        <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
          {user?.email_alias && (
            <Text style={styles.aliasLabel}>{user.email_alias}</Text>
          )}
        </View>
      </View>

      {/* Filter bar */}
      <View style={styles.filterBar}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterBtn, filter === f.key && styles.filterBtnActive]}
            onPress={() => setFilter(f.key)}
          >
            <Ionicons
              name={f.icon as any}
              size={14}
              color={filter === f.key ? Colors.background : Colors.textMuted}
            />
            <Text style={[styles.filterLabel, filter === f.key && styles.filterLabelActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Content */}
      {!user ? (
        <View style={styles.center}>
          <Ionicons name="lock-closed-outline" size={48} color={Colors.textMuted} />
          <Text style={styles.emptyText}>Sign in to access your email</Text>
        </View>
      ) : isLoading && threads.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.emptyText}>Loading mail…</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={48} color={Colors.error} />
          <Text style={styles.emptyText}>Failed to load emails</Text>
          <TouchableOpacity onPress={refresh} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : threads.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="mail-open-outline" size={48} color={Colors.textMuted} />
          <Text style={styles.emptyText}>No emails yet</Text>
          <Text style={styles.emptySubtext}>
            {user.email_alias
              ? `Your email: ${user.email_alias}`
              : 'Claim a handle to get your email address'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={threads}
          keyExtractor={(item) => item.thread_id}
          renderItem={renderThread}
          refreshControl={
            <RefreshControl refreshing={isLoading} onRefresh={refresh} tintColor={Colors.primary} />
          }
          contentContainerStyle={styles.listContent}
        />
      )}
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
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: Spacing.sm,
  },
  backBtn: {
    padding: Spacing.xs,
  },
  headerTitle: {
    ...Typography.h2,
    color: Colors.text,
    flex: 1,
  },
  aliasLabel: {
    ...Typography.caption,
    color: Colors.primary,
    backgroundColor: Colors.primary + '20',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    overflow: 'hidden',
  },
  filterBar: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.xs,
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface,
  },
  filterBtnActive: {
    backgroundColor: Colors.primary,
  },
  filterLabel: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  filterLabelActive: {
    color: Colors.background,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.xl,
  },
  emptyText: {
    ...Typography.body,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  emptySubtext: {
    ...Typography.caption,
    color: Colors.textMuted,
    textAlign: 'center',
    fontFamily: 'monospace',
  },
  retryBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  retryText: {
    ...Typography.body,
    color: Colors.background,
    fontWeight: '600',
  },
  listContent: {
    paddingBottom: Spacing.xl,
  },
  threadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: Spacing.sm,
  },
  threadRowUnread: {
    backgroundColor: Colors.primary + '08',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 16,
  },
  threadContent: {
    flex: 1,
  },
  threadTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  threadSender: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
    marginRight: Spacing.sm,
  },
  threadSenderUnread: {
    fontWeight: '700',
  },
  threadTime: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  threadSubject: {
    ...Typography.caption,
    color: Colors.text,
    marginTop: 2,
  },
  threadSubjectUnread: {
    fontWeight: '700',
  },
  threadPreview: {
    ...Typography.caption,
    color: Colors.textMuted,
    marginTop: 1,
  },
  unreadDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unreadCount: {
    color: Colors.white,
    fontSize: 11,
    fontWeight: '700',
  },
});
