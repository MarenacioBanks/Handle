import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Animated,
  ActivityIndicator,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { toVoiceCallRoute, toVideoCallRoute, safeBack } from '@/lib/routes';
import { useState, useRef, useEffect, useCallback } from 'react';
import { useTextGeneration } from '@fastshot/ai';
import * as Haptics from 'expo-haptics';
import { sendEmail } from '@/lib/email';

interface EmailMessage {
  id: string;
  sender: string;
  senderEmail: string;
  content: string;
  timestamp: Date;
  isMe: boolean;
}

// Mock email thread data
const MOCK_EMAIL_THREAD: EmailMessage[] = [
  {
    id: '1',
    sender: 'Sarah Johnson',
    senderEmail: 'sarah.j@company.com',
    content: 'Hi team,\n\nI wanted to reach out regarding our Q3 strategy call. As discussed, we need to finalize our roadmap priorities before the board meeting next week.\n\nKey points we need to address:\n• Revenue forecasting for Q4\n• Product launch timeline adjustments\n• Resource allocation for the new initiative\n\nPlease review the attached deck and let me know your thoughts by EOD Friday.',
    timestamp: new Date('2024-01-15T09:00:00'),
    isMe: false,
  },
  {
    id: '2',
    sender: 'You',
    senderEmail: 'me@company.com',
    content: 'Thanks Sarah!\n\nI\'ve reviewed the deck and have some thoughts on the revenue forecasting section. Can we schedule a quick sync tomorrow?',
    timestamp: new Date('2024-01-15T10:30:00'),
    isMe: true,
  },
  {
    id: '3',
    sender: 'Sarah Johnson',
    senderEmail: 'sarah.j@company.com',
    content: 'Absolutely! How does 2pm work for you?\n\nAlso, I wanted to loop in Alex on this - he has some valuable insights on the product launch timeline that we discussed last week.',
    timestamp: new Date('2024-01-15T11:15:00'),
    isMe: false,
  },
  {
    id: '4',
    sender: 'Alex Martinez',
    senderEmail: 'alex.m@company.com',
    content: 'Hi all,\n\nThanks for including me! I\'ve been working on the timeline adjustments and have some good news - we might be able to accelerate the launch by 2 weeks if we prioritize the core features.\n\nI\'ll prepare a detailed breakdown for tomorrow\'s call.',
    timestamp: new Date('2024-01-15T14:22:00'),
    isMe: false,
  },
];

export default function EmailChatScreen() {
  const insets = useSafeAreaInsets();
  const { id: idRaw } = useLocalSearchParams();
  const id = Array.isArray(idRaw) ? idRaw[0] : idRaw;
  const [messages, setMessages] = useState<EmailMessage[]>(MOCK_EMAIL_THREAD);
  const [replyText, setReplyText] = useState('');
  const [showSummary, setShowSummary] = useState(true);
  const [summary, setSummary] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const scrollViewRef = useRef<ScrollView>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const { generateText, isLoading: isGeneratingSummary } = useTextGeneration();

  // Pulse animation for AI indicator
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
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
  }, [pulseAnim]);

  const generateSummary = useCallback(async () => {
    const threadContent = messages.map((m) => `${m.sender}: ${m.content}`).join('\n\n');

    try {
      const result = await generateText(
        `Generate a concise TL;DR summary (2-3 sentences max) of this email thread. Focus on the key decisions, action items, and outcomes:\n\n${threadContent}`
      );
      if (result) {
        setSummary(result);
      }
    } catch (error) {
      console.error('Error generating summary:', error);
      setSummary(
        'Q3 strategy discussion with focus on revenue forecasting, product launch timeline, and resource allocation. Meeting scheduled for tomorrow at 2pm. Possible 2-week launch acceleration.'
      );
    }
  }, [generateText, messages]);

  // Generate TL;DR summary on mount
  useEffect(() => {
    generateSummary();
  }, [generateSummary]);

  const sendReply = async () => {
    const text = replyText.trim();
    if (!text || isSending) return;

    setIsSending(true);
    setSendError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // Mock-thread routing: send to the most recent non-me sender in the thread
    const lastExternal = [...messages].reverse().find((m) => !m.isMe);
    const to = lastExternal?.senderEmail ?? 'test@example.com';

    // Optimistic UI
    const newMessage: EmailMessage = {
      id: Date.now().toString(),
      sender: 'You',
      senderEmail: 'me@company.com',
      content: text,
      timestamp: new Date(),
      isMe: true,
    };

    setMessages((prev) => [...prev, newMessage]);
    setReplyText('');

    try {
      await sendEmail({
        to,
        subject: 'Re: Q3 Strategy Call Notes',
        text,
      });

      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to send email';
      setSendError(msg);
    } finally {
      setIsSending(false);
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const getAvatarColor = (sender: string) => {
    const colors = [Colors.primary, Colors.success, Colors.warning, '#9333EA'];
    const index = sender.charCodeAt(0) % colors.length;
    return colors[index];
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => safeBack()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>

        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>Re: Q3 Strategy Call Notes</Text>
          <Text style={styles.headerSubtitle}>3 participants</Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.push(toVoiceCallRoute({ userId: id }))}
          >
            <Ionicons name="call" size={18} color={Colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.push(toVideoCallRoute({ userId: id }))}
          >
            <Ionicons name="videocam" size={18} color={Colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* AI TL;DR Summary */}
      {showSummary && (
        <BlurView intensity={30} tint="dark" style={styles.summaryCard}>
          <TouchableOpacity
            style={styles.summaryClose}
            onPress={() => setShowSummary(false)}
          >
            <Ionicons name="close" size={16} color={Colors.textSecondary} />
          </TouchableOpacity>

          <View style={styles.summaryHeader}>
            <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
              <Ionicons name="sparkles" size={16} color={Colors.primary} />
            </Animated.View>
            <Text style={styles.summaryLabel}>Newell AI • TL;DR</Text>
          </View>

          {isGeneratingSummary ? (
            <View style={styles.summaryLoading}>
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text style={styles.loadingText}>Generating summary...</Text>
            </View>
          ) : (
            <Text style={styles.summaryText}>
              {summary || 'Unable to generate summary'}
            </Text>
          )}
        </BlurView>
      )}

      {/* Chat-like Email Thread */}
      <ScrollView
        ref={scrollViewRef}
        style={styles.messagesContainer}
        contentContainerStyle={styles.messagesContent}
        showsVerticalScrollIndicator={false}
      >
        {messages.map((message, index) => (
          <View
            key={message.id}
            style={[
              styles.messageWrapper,
              message.isMe ? styles.myMessageWrapper : styles.otherMessageWrapper,
            ]}
          >
            {!message.isMe && (
              <View
                style={[
                  styles.avatar,
                  { backgroundColor: getAvatarColor(message.sender) + '30' },
                ]}
              >
                <Text style={[styles.avatarText, { color: getAvatarColor(message.sender) }]}>
                  {message.sender.charAt(0)}
                </Text>
              </View>
            )}

            <View
              style={[
                styles.messageBubble,
                message.isMe ? styles.myBubble : styles.otherBubble,
              ]}
            >
              {!message.isMe && (
                <Text style={styles.senderName}>{message.sender}</Text>
              )}
              <Text style={[styles.messageText, message.isMe && styles.myMessageText]}>
                {message.content}
              </Text>
              <Text style={[styles.messageTime, message.isMe && styles.myMessageTime]}>
                {formatTime(message.timestamp)}
              </Text>
            </View>
          </View>
        ))}

        <View style={{ height: Spacing.lg }} />
      </ScrollView>

      {/* Reply Input */}
      <View style={[styles.replyContainer, { paddingBottom: insets.bottom + Spacing.sm }]}>
        {sendError ? (
          <Text style={styles.sendErrorText}>{sendError}</Text>
        ) : null}
        <TouchableOpacity style={styles.attachButton}>
          <Ionicons name="attach" size={24} color={Colors.primary} />
        </TouchableOpacity>

        <TextInput
          style={styles.replyInput}
          placeholder="Reply to thread..."
          placeholderTextColor={Colors.textMuted}
          value={replyText}
          onChangeText={setReplyText}
          multiline
        />

        <TouchableOpacity style={styles.micButton}>
          <Ionicons name="mic-outline" size={24} color={Colors.primary} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.sendButton,
            (!replyText.trim() || isSending) && styles.sendButtonDisabled,
          ]}
          onPress={sendReply}
          disabled={!replyText.trim() || isSending}
        >
          {isSending ? (
            <ActivityIndicator size="small" color={Colors.background} />
          ) : (
            <Ionicons
              name="send"
              size={20}
              color={replyText.trim() ? Colors.background : Colors.textMuted}
            />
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
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backButton: {
    marginRight: Spacing.sm,
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  headerSubtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  headerButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.primary + '40',
  },
  summaryCard: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
    overflow: 'hidden',
  },
  summaryClose: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    zIndex: 1,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  summaryLabel: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    marginLeft: Spacing.xs,
    letterSpacing: 0.5,
  },
  summaryLoading: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  loadingText: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    marginLeft: Spacing.sm,
  },
  summaryText: {
    ...Typography.bodySmall,
    color: Colors.text,
    lineHeight: 20,
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  messageWrapper: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
  },
  myMessageWrapper: {
    justifyContent: 'flex-end',
  },
  otherMessageWrapper: {
    justifyContent: 'flex-start',
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.sm,
  },
  avatarText: {
    ...Typography.body,
    fontWeight: '700',
  },
  messageBubble: {
    maxWidth: '80%',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  myBubble: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 4,
  },
  otherBubble: {
    backgroundColor: Colors.surface,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  senderName: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  messageText: {
    ...Typography.bodySmall,
    color: Colors.text,
    lineHeight: 20,
  },
  myMessageText: {
    color: Colors.background,
  },
  messageTime: {
    ...Typography.caption,
    color: Colors.textMuted,
    marginTop: Spacing.xs,
    textAlign: 'right',
  },
  myMessageTime: {
    color: 'rgba(15, 23, 42, 0.6)',
  },
  replyContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.background,
    gap: Spacing.sm,
  },
  sendErrorText: {
    position: 'absolute',
    top: -18,
    left: Spacing.lg,
    right: Spacing.lg,
    ...Typography.caption,
    color: Colors.error,
  },
  attachButton: {
    padding: Spacing.xs,
  },
  replyInput: {
    flex: 1,
    maxHeight: 100,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    color: Colors.text,
    ...Typography.body,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  micButton: {
    padding: Spacing.xs,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: Colors.surface,
  },
});
