import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import React, { useState, useRef, useCallback, useEffect } from 'react';
import * as Haptics from 'expo-haptics';

import { safeBack } from '@/lib/routes';
import { sendEmail } from '@/lib/email';
import { useUser } from '@/hooks/useUser';
import { useMailThread, type MailMessage } from '@/hooks/useMailbox';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export default function EmailThreadScreen() {
  const insets = useSafeAreaInsets();
  const { id: threadOrUserId, email: targetEmail } = useLocalSearchParams<{
    id: string;
    email?: string;
  }>();

  const { user } = useUser();
  const userId = user?.id;
  const userEmailAlias = user?.email_alias ?? user?.email ?? '';

  const { messages, isLoading, error, refresh, markThreadRead } = useMailThread(
    userId,
    threadOrUserId
  );

  const [replyText, setReplyText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [composeMode, setComposeMode] = useState(false);
  const [composeSubject, setComposeSubject] = useState('');
  const scrollViewRef = useRef<ScrollView>(null);

  // Determine if this is a new compose (navigated from dialer with email param)
  // vs opening an existing thread
  const isNewCompose = messages.length === 0 && Boolean(targetEmail);

  useEffect(() => {
    if (isNewCompose) {
      setComposeMode(true);
    }
  }, [isNewCompose]);

  // Mark thread as read when opened
  useEffect(() => {
    if (messages.length > 0) {
      markThreadRead();
    }
  }, [messages.length, markThreadRead]);

  const sendReply = useCallback(async () => {
    const text = replyText.trim();
    if (!text || isSending) return;

    setIsSending(true);
    setSendError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // Determine recipient
    let toAddress: string;
    let subject: string;

    if (composeMode && targetEmail) {
      toAddress = targetEmail;
      subject = composeSubject || 'Message from Handle';
    } else {
      // Reply to the most recent non-me sender
      const lastInbound = [...messages].reverse().find(m => m.direction === 'inbound');
      toAddress = lastInbound?.from_address ?? targetEmail ?? '';
      subject = messages[0]?.subject
        ? `Re: ${messages[0].subject.replace(/^Re:\s*/i, '')}`
        : 'Reply from Handle';
    }

    if (!toAddress) {
      setSendError('No recipient address');
      setIsSending(false);
      return;
    }

    try {
      // Send via Edge Function
      await sendEmail({
        to: toAddress,
        subject,
        text,
      });

      // Log outbound email to mailbox table
      if (isSupabaseConfigured && supabase && userId) {
        const threadId =
          messages.length > 0
            ? messages[0].thread_id ?? messages[0].id
            : undefined;

        await supabase.from('mailbox').insert({
          user_id: userId,
          direction: 'outbound',
          from_address: userEmailAlias,
          to_address: toAddress,
          subject,
          body_text: text,
          thread_id: threadId ?? undefined,
          in_reply_to: messages.length > 0 ? messages[messages.length - 1].id : undefined,
        });
      }

      setReplyText('');
      if (composeMode) setComposeMode(false);
      refresh();

      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to send email';
      setSendError(msg);
    } finally {
      setIsSending(false);
    }
  }, [replyText, isSending, messages, composeMode, composeSubject, targetEmail, userId, userEmailAlias, refresh]);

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

  const renderMessage = (msg: MailMessage) => {
    const isMe = msg.direction === 'outbound';
    const displayName = isMe ? 'You' : (msg.from_name ?? msg.from_address);

    return (
      <View key={msg.id} style={[styles.messageCard, isMe && styles.messageCardMe]}>
        <View style={styles.messageHeader}>
          <View style={[styles.avatar, { backgroundColor: getAvatarColor(msg.from_address) }]}>
            <Text style={styles.avatarText}>{displayName[0]?.toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.senderName}>{displayName}</Text>
            <Text style={styles.senderEmail}>{msg.from_address}</Text>
          </View>
          <Text style={styles.timestamp}>{formatTime(msg.sent_at)}</Text>
        </View>
        <Text style={styles.messageBody}>{msg.body_text ?? msg.body_html ?? ''}</Text>
      </View>
    );
  };

  // ── Compose mode (new email) ──────────────────────────────────────────
  if (composeMode) {
    return (
      <KeyboardAvoidingView
        style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => safeBack()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={24} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>New Email</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView style={styles.composeBody}>
          <View style={styles.composeField}>
            <Text style={styles.composeLabel}>To</Text>
            <Text style={styles.composeValue}>{targetEmail}</Text>
          </View>
          <View style={styles.composeField}>
            <Text style={styles.composeLabel}>Subject</Text>
            <TextInput
              style={styles.composeInput}
              value={composeSubject}
              onChangeText={setComposeSubject}
              placeholder="Subject"
              placeholderTextColor={Colors.textMuted}
            />
          </View>
          <TextInput
            style={styles.composeBodyInput}
            value={replyText}
            onChangeText={setReplyText}
            placeholder="Write your message..."
            placeholderTextColor={Colors.textMuted}
            multiline
            textAlignVertical="top"
          />
        </ScrollView>

        {sendError && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>⚠️ {sendError}</Text>
          </View>
        )}

        <View style={[styles.composeActions, { paddingBottom: insets.bottom + Spacing.sm }]}>
          <TouchableOpacity
            style={[styles.sendBtn, (!replyText.trim() || isSending) && styles.sendBtnDisabled]}
            disabled={!replyText.trim() || isSending}
            onPress={sendReply}
          >
            {isSending ? (
              <ActivityIndicator size="small" color={Colors.background} />
            ) : (
              <>
                <Ionicons name="send" size={18} color={Colors.background} />
                <Text style={styles.sendBtnText}>Send</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // ── Thread view ───────────────────────────────────────────────────────
  const threadSubject = messages[0]?.subject ?? 'Email';

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => safeBack()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>{threadSubject}</Text>
          <Text style={styles.headerSubtitle}>{messages.length} message{messages.length !== 1 ? 's' : ''}</Text>
        </View>
      </View>

      {isLoading && messages.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading thread…</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={48} color={Colors.error} />
          <Text style={styles.errorText}>Failed to load emails</Text>
          <TouchableOpacity onPress={refresh} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : messages.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="mail-outline" size={48} color={Colors.textMuted} />
          <Text style={styles.emptyText}>No messages yet</Text>
        </View>
      ) : (
        <ScrollView
          ref={scrollViewRef}
          style={styles.messageList}
          contentContainerStyle={styles.messageListContent}
          refreshControl={
            <RefreshControl refreshing={isLoading} onRefresh={refresh} tintColor={Colors.primary} />
          }
          onContentSizeChange={() =>
            scrollViewRef.current?.scrollToEnd({ animated: false })
          }
        >
          {messages.map(renderMessage)}
        </ScrollView>
      )}

      {/* Reply bar */}
      {sendError && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>⚠️ {sendError}</Text>
        </View>
      )}

      <View style={[styles.replyBar, { paddingBottom: insets.bottom + Spacing.xs }]}>
        <TextInput
          style={styles.replyInput}
          value={replyText}
          onChangeText={setReplyText}
          placeholder="Reply…"
          placeholderTextColor={Colors.textMuted}
          multiline
        />
        <TouchableOpacity
          style={[styles.replySendBtn, (!replyText.trim() || isSending) && styles.sendBtnDisabled]}
          disabled={!replyText.trim() || isSending}
          onPress={sendReply}
        >
          {isSending ? (
            <ActivityIndicator size="small" color={Colors.background} />
          ) : (
            <Ionicons name="send" size={20} color={Colors.background} />
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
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
  backButton: {
    padding: Spacing.xs,
  },
  headerTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  headerSubtitle: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  loadingText: {
    ...Typography.body,
    color: Colors.textMuted,
    marginTop: Spacing.sm,
  },
  emptyText: {
    ...Typography.body,
    color: Colors.textMuted,
  },
  messageList: {
    flex: 1,
  },
  messageListContent: {
    padding: Spacing.md,
    gap: Spacing.md,
  },
  messageCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: Colors.primary,
  },
  messageCardMe: {
    borderLeftColor: Colors.textMuted,
  },
  messageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 14,
  },
  senderName: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  senderEmail: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  timestamp: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  messageBody: {
    ...Typography.body,
    color: Colors.text,
    lineHeight: 22,
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.surface,
    gap: Spacing.sm,
  },
  replyInput: {
    flex: 1,
    ...Typography.body,
    color: Colors.text,
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  replySendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorBanner: {
    backgroundColor: Colors.error + '20',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  errorText: {
    ...Typography.caption,
    color: Colors.error,
  },
  retryBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.sm,
  },
  retryText: {
    ...Typography.body,
    color: Colors.background,
    fontWeight: '600',
  },
  // Compose mode styles
  composeBody: {
    flex: 1,
    padding: Spacing.md,
  },
  composeField: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: Spacing.sm,
  },
  composeLabel: {
    ...Typography.body,
    color: Colors.textMuted,
    fontWeight: '600',
    width: 60,
  },
  composeValue: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
  },
  composeInput: {
    flex: 1,
    ...Typography.body,
    color: Colors.text,
  },
  composeBodyInput: {
    ...Typography.body,
    color: Colors.text,
    marginTop: Spacing.md,
    minHeight: 200,
    textAlignVertical: 'top',
  },
  composeActions: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  sendBtnDisabled: {
    opacity: 0.4,
  },
  sendBtnText: {
    ...Typography.body,
    color: Colors.background,
    fontWeight: '700',
  },
});
