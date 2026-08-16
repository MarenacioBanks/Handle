import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Modal,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { safeBack } from '@/lib/routes';
import { resolveHandleOrNull } from '@/lib/handle-resolver';
import { useState, useRef, useEffect, useCallback } from 'react';
// import { useTextGeneration } from '@fastshot/ai';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { BlurView } from 'expo-blur';
import { SmartReplyPro } from '@/components/ai/SmartReplyPro';
import { VoiceMessageBubble } from '@/components/ai/VoiceMessageBubble';
import { ImageScanner } from '@/components/ai/ImageScanner';
// import { AIThinkingIndicator } from '@/components/ai/AIThinkingIndicator';
import { ToneAnalysisBadge } from '@/components/tactical/ToneAnalysisBadge';
import { MediaVault } from '@/components/tactical/MediaVault';
import { TypingIndicator } from '@/components/chat/TypingIndicator';
import { MessageStatusIndicator } from '@/components/chat/MessageStatusIndicator';
import { useMessages } from '@/hooks/useMessages';
import { useUser } from '@/hooks/useUser';
import { useUserProfile } from '@/hooks/useUserProfile';
// import { Database } from '@/lib/database.types';
import { storageService } from '@/lib/storage';
import { logger } from '@/lib/logger';
import type { MessageStatus } from '@/lib/realtime';

interface ChatMessage {
  id: string;
  content: string;
  sender: 'user' | 'other';
  timestamp: Date;
  type: 'text' | 'voice' | 'image';
  mediaUri?: string;
  voiceDuration?: number;
  read_at?: string | null;
}

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const { id: otherUserIdRaw } = useLocalSearchParams<{ id: string }>();
  const otherUserIdParam = otherUserIdRaw ? decodeURIComponent(otherUserIdRaw) : otherUserIdRaw;

  const [otherUserId, setOtherUserId] = useState<string | null>(null);
  const [resolveError, setResolveError] = useState<string | null>(null);

  // Allow /chat/@handle
  useEffect(() => {
    const run = async () => {
      setResolveError(null);

      if (!otherUserIdParam) {
        setOtherUserId(null);
        return;
      }

      if (otherUserIdParam.startsWith('@')) {
        const resolved = await resolveHandleOrNull(otherUserIdParam);
        if (!resolved) {
          setOtherUserId(null);
          setResolveError('Handle not found');
          return;
        }
        setOtherUserId(resolved.user.id);
        return;
      }

      setOtherUserId(otherUserIdParam);
    };

    run().catch((e) => console.warn('[Chat] resolve handle failed:', e));
  }, [otherUserIdParam]);
  const { user } = useUser();

  const { profile: otherUserProfile } = useUserProfile(otherUserId || '');
  
  // Use real-time messages hook
  const {
    messages: dbMessages,
    sendMessage: sendDbMessage,
    markAsRead,
    isOtherUserTyping,
    sendTyping,
  } = useMessages(user?.id || '', otherUserId || '');
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [showMediaVault, setShowMediaVault] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const recordingPulse = useRef(new Animated.Value(1)).current;

  // --- Mark incoming messages as read when they appear ---
  useEffect(() => {
    if (!user?.id) return;
    const unreadFromOther = dbMessages.filter(
      (m) => m.sender_id !== user.id && !m.read_at,
    );
    for (const msg of unreadFromOther) {
      markAsRead(msg.id);
    }
  }, [dbMessages, user?.id, markAsRead]);

  // --- Broadcast typing status on input changes ---
  const handleTextChange = useCallback(
    (text: string) => {
      setInputText(text);

      if (text.trim().length > 0) {
        sendTyping(true);
        // Auto-stop typing after 2 s of no further input
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
        typingTimerRef.current = setTimeout(() => sendTyping(false), 2000);
      } else {
        sendTyping(false);
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      }
    },
    [sendTyping],
  );

  /** Derive a UI-level message status from the DB row. */
  const getMessageStatus = useCallback(
    (msg: ChatMessage): MessageStatus => {
      if (msg.read_at) return 'read';
      // We don't track 'delivered' separately in the DB yet — treat sent as delivered
      return 'sent';
    },
    [],
  );

  // Transform database messages to UI format
  const messages: ChatMessage[] = dbMessages.map((msg) => ({
    id: msg.id,
    content: msg.content || '',
    sender: msg.sender_id === user?.id ? 'user' : 'other',
    timestamp: new Date(msg.created_at || Date.now()),
    type: msg.media_type === 'image' ? 'image' : msg.media_type === 'voice' ? 'voice' : 'text',
    mediaUri: msg.media_url || undefined,
    voiceDuration: msg.media_duration || undefined,
    read_at: msg.read_at,
  }));

  const conversationHistory = messages.map((m) => ({
    role: m.sender === 'user' ? 'user' as const : 'other' as const,
    content: m.content,
  }));

  // Recording pulse animation
  useEffect(() => {
    if (isRecording) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(recordingPulse, {
            toValue: 1.3,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(recordingPulse, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      recordingPulse.stopAnimation();
      recordingPulse.setValue(1);
    }
  }, [isRecording, recordingPulse]);

  const sendMessage = async (text?: string) => {
    const messageText = text || inputText.trim();
    if (messageText && user) {
      try {
        sendTyping(false);
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
        await sendDbMessage(messageText);
        setInputText('');
        
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      } catch (error) {
        console.error('Failed to send message:', error);
        // TODO: Show error toast to user
      }
    }
  };

  const handleSmartReplySelect = (reply: string) => {
    setInputText(reply);
    sendMessage(reply);
  };

  const handleStartRecording = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsRecording(true);
  };

  const handleStopRecording = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setIsRecording(false);

    // TODO: Implement actual voice recording with expo-av
    // For now, send a text placeholder
    // In production: record audio, upload to storage, send with media_url
    if (user) {
      try {
        // Placeholder: In production, this would be:
        // const recordingUri = await Audio.Recording.stopAndUnloadAsync();
        // const uploadResult = await storageService.uploadVoice(recordingUri, user.id);
        // await sendDbMessage('', uploadResult.url, 'voice', uploadResult.size, uploadResult.mimeType, duration);
        
        await sendDbMessage('[Voice message - Recording not implemented]');
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      } catch (error) {
        console.error('Failed to send voice message:', error);
      }
    }
  };

  const handleImagePick = async () => {
    setShowAttachMenu(false);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0] && user) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      try {
        // Upload image to Supabase Storage
        const uploadResult = await storageService.uploadImage(
          result.assets[0].uri,
          user.id
        );

        if (uploadResult) {
          // Send message with media attachment
          await sendDbMessage('', uploadResult.url, 'image', uploadResult.size, uploadResult.mimeType);
        } else {
          // Fallback to text placeholder if upload fails
          await sendDbMessage('[Image - Upload failed]');
        }

        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      } catch (error) {
        console.error('Failed to send image:', error);
      }
    }
  };

  const handleCameraCapture = async () => {
    setShowAttachMenu(false);
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0] && user) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      try {
        // Upload camera image to Supabase Storage
        const uploadResult = await storageService.uploadImage(
          result.assets[0].uri,
          user.id
        );

        if (uploadResult) {
          // Send message with media attachment
          await sendDbMessage('', uploadResult.url, 'image', uploadResult.size, uploadResult.mimeType);
        } else {
          // Fallback to text placeholder if upload fails
          await sendDbMessage('[Image - Upload failed]');
        }

        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      } catch (error) {
        console.error('Failed to send camera image:', error);
      }
    }
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    if (item.type === 'voice' && item.mediaUri) {
      return (
        <VoiceMessageBubble
          audioUri={item.mediaUri}
          duration={item.voiceDuration || 10}
          isFromUser={item.sender === 'user'}
          timestamp={item.timestamp}
          isPlaying={playingVoiceId === item.id}
          onPlayToggle={() => {
            setPlayingVoiceId(playingVoiceId === item.id ? null : item.id);
          }}
        />
      );
    }

    if (item.type === 'image' && item.mediaUri) {
      return (
        <ImageScanner
          imageUri={item.mediaUri}
          isFromUser={item.sender === 'user'}
          timestamp={item.timestamp}
          onActionSelect={(action) => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            logger.debug('[Chat] Action selected:', action);
          }}
        />
      );
    }

    return (
      <View
        style={[
          styles.messageContainer,
          item.sender === 'user' ? styles.userMessage : styles.otherMessage,
        ]}
      >
        <View
          style={[
            styles.messageBubble,
            item.sender === 'user' ? styles.userBubble : styles.otherBubble,
          ]}
        >
          {item.sender === 'other' && item.content.length > 10 && (
            <View style={styles.toneAnalysis}>
              <ToneAnalysisBadge message={item.content} />
            </View>
          )}
          <Text
            style={[
              styles.messageText,
              item.sender === 'user' ? styles.userText : styles.otherText,
            ]}
          >
            {item.content}
          </Text>
          {item.sender === 'user' ? (
            <MessageStatusIndicator
              status={getMessageStatus(item)}
              timestamp={item.timestamp}
            />
          ) : (
            <Text
              style={[styles.messageTime, styles.otherTime]}
            >
              {item.timestamp.toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
              })}
            </Text>
          )}
        </View>
      </View>
    );
  };

  // If we couldn't resolve, show a minimal error state.
  if (resolveError) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <StatusBar style="light" />
        <View style={{ padding: Spacing.lg }}>
          <TouchableOpacity onPress={() => safeBack()} style={{ marginBottom: Spacing.lg }}>
            <Ionicons name="chevron-back" size={24} color={Colors.text} />
          </TouchableOpacity>
          <Text style={{ ...Typography.h2, color: Colors.text, marginBottom: Spacing.sm }}>
            Unable to open chat
          </Text>
          <Text style={{ ...Typography.body, color: Colors.textSecondary }}>
            {resolveError}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => safeBack()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>

        <View style={styles.headerInfo}>
          <View style={styles.headerAvatar}>
            {otherUserProfile?.avatar_url ? (
              <View style={styles.headerAvatarPlaceholder}>
                <Text style={styles.headerAvatarText}>
                  {otherUserProfile.handle[0]?.toUpperCase()}
                </Text>
              </View>
            ) : (
              <Ionicons name="person" size={20} color={Colors.primary} />
            )}
          </View>
          <View>
            <Text style={styles.headerTitle}>
              @{otherUserProfile?.handle || 'User'}
            </Text>
            <Text style={styles.headerStatus}>
              {otherUserProfile?.full_name || 'Loading...'}
            </Text>
          </View>
        </View>

        <TouchableOpacity style={styles.pingButton}>
          <Ionicons name="flash" size={18} color={Colors.primary} />
          <Text style={styles.pingText}>Ping</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={{ marginLeft: Spacing.sm }}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setShowMediaVault(true);
          }}
        >
          <Ionicons name="folder-open" size={24} color={Colors.text} />
        </TouchableOpacity>
        <TouchableOpacity
          style={{ marginLeft: Spacing.sm }}
          disabled={!otherUserId}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push(`/voice-call/${encodeURIComponent(otherUserId || '')}`);
          }}
        >
          <Ionicons name="call-outline" size={24} color={otherUserId ? Colors.text : Colors.textMuted} />
        </TouchableOpacity>
        <TouchableOpacity
          style={{ marginLeft: Spacing.md }}
          disabled={!otherUserId}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push(`/video-call/${encodeURIComponent(otherUserId || '')}`);
          }}
        >
          <Ionicons name="videocam-outline" size={24} color={otherUserId ? Colors.text : Colors.textMuted} />
        </TouchableOpacity>
      </View>

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.messagesList}
        showsVerticalScrollIndicator={false}
      />

      {/* Typing Indicator */}
      <TypingIndicator
        handle={otherUserProfile?.handle ? `@${otherUserProfile.handle}` : '@user'}
        visible={isOtherUserTyping}
      />

      {/* AI Smart Reply Pro */}
      <SmartReplyPro
        conversationHistory={conversationHistory}
        onSelectReply={handleSmartReplySelect}
        contactName="AlexM"
      />

      {/* Recording Indicator */}
      {isRecording && (
        <BlurView intensity={40} tint="dark" style={styles.recordingOverlay}>
          <Animated.View
            style={[
              styles.recordingIndicator,
              { transform: [{ scale: recordingPulse }] },
            ]}
          >
            <View style={styles.recordingDot} />
          </Animated.View>
          <Text style={styles.recordingText}>Recording...</Text>
          <Text style={styles.recordingHint}>Release to send</Text>
        </BlurView>
      )}

      {/* Input */}
      <View style={[styles.inputContainer, { paddingBottom: insets.bottom + Spacing.sm }]}>
        <TouchableOpacity
          style={styles.inputButton}
          onPress={() => setShowAttachMenu(true)}
        >
          <Ionicons name="add-circle-outline" size={28} color={Colors.primary} />
        </TouchableOpacity>

        <TextInput
          style={styles.input}
          placeholder="Message..."
          placeholderTextColor={Colors.textMuted}
          value={inputText}
          onChangeText={handleTextChange}
          multiline
        />

        {inputText.trim() ? (
          <TouchableOpacity style={styles.sendButton} onPress={() => sendMessage()}>
            <Ionicons name="send" size={20} color={Colors.background} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.inputButton, isRecording && styles.recordingActive]}
            onPressIn={handleStartRecording}
            onPressOut={handleStopRecording}
          >
            <Ionicons
              name="mic"
              size={24}
              color={isRecording ? Colors.background : Colors.primary}
            />
          </TouchableOpacity>
        )}
      </View>

      {/* Attachment Menu Modal */}
      <Modal
        visible={showAttachMenu}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAttachMenu(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowAttachMenu(false)}
        >
          <BlurView intensity={80} tint="dark" style={styles.attachMenu}>
            <View style={styles.attachMenuHandle} />
            <Text style={styles.attachMenuTitle}>Share</Text>

            <View style={styles.attachOptions}>
              <TouchableOpacity style={styles.attachOption} onPress={handleImagePick}>
                <View style={[styles.attachIcon, { backgroundColor: Colors.primary + '20' }]}>
                  <Ionicons name="images" size={24} color={Colors.primary} />
                </View>
                <Text style={styles.attachLabel}>Gallery</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.attachOption} onPress={handleCameraCapture}>
                <View style={[styles.attachIcon, { backgroundColor: Colors.success + '20' }]}>
                  <Ionicons name="camera" size={24} color={Colors.success} />
                </View>
                <Text style={styles.attachLabel}>Camera</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.attachOption}>
                <View style={[styles.attachIcon, { backgroundColor: Colors.warning + '20' }]}>
                  <Ionicons name="document" size={24} color={Colors.warning} />
                </View>
                <Text style={styles.attachLabel}>Document</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.attachOption}>
                <View style={[styles.attachIcon, { backgroundColor: Colors.error + '20' }]}>
                  <Ionicons name="location" size={24} color={Colors.error} />
                </View>
                <Text style={styles.attachLabel}>Location</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => setShowAttachMenu(false)}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </BlurView>
        </TouchableOpacity>
      </Modal>

      {/* Media Vault Modal */}
      <Modal
        visible={showMediaVault}
        animationType="slide"
        onRequestClose={() => setShowMediaVault(false)}
      >
        <View style={styles.vaultContainer}>
          <View style={styles.vaultHeader}>
            <Text style={styles.vaultTitle}>Mission Files</Text>
            <TouchableOpacity onPress={() => setShowMediaVault(false)}>
              <Ionicons name="close" size={28} color={Colors.text} />
            </TouchableOpacity>
          </View>
          <MediaVault
            conversationId={otherUserId || ''}
            mediaItems={messages
              .filter(m => m.type === 'image' && m.mediaUri)
              .map(m => ({
                id: m.id,
                uri: m.mediaUri!,
                type: 'image' as const,
                timestamp: m.timestamp,
              }))}
          />
        </View>
      </Modal>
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
    marginRight: Spacing.md,
  },
  headerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.sm,
  },
  headerTitle: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  headerStatus: {
    ...Typography.caption,
    color: Colors.primary,
  },
  pingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary + '20',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    gap: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
  },
  pingText: {
    ...Typography.bodySmall,
    color: Colors.primary,
    fontWeight: '600',
  },
  messagesList: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  messageContainer: {
    marginBottom: Spacing.md,
  },
  userMessage: {
    alignItems: 'flex-end',
  },
  otherMessage: {
    alignItems: 'flex-start',
  },
  messageBubble: {
    maxWidth: '75%',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  userBubble: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 4,
  },
  otherBubble: {
    backgroundColor: Colors.surface,
    borderBottomLeftRadius: 4,
  },
  messageText: {
    ...Typography.body,
    marginBottom: Spacing.xs,
  },
  userText: {
    color: Colors.background,
  },
  otherText: {
    color: Colors.text,
  },
  messageTime: {
    ...Typography.caption,
  },
  userTime: {
    color: 'rgba(15, 23, 42, 0.7)',
  },
  otherTime: {
    color: Colors.textMuted,
  },
  recordingOverlay: {
    position: 'absolute',
    top: 120,
    left: Spacing.lg,
    right: Spacing.lg,
    alignItems: 'center',
    padding: Spacing.xl,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.error + '40',
  },
  recordingIndicator: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.error + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  recordingDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.error,
  },
  recordingText: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  recordingHint: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.background,
  },
  inputButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  recordingActive: {
    backgroundColor: Colors.error,
  },
  input: {
    flex: 1,
    maxHeight: 100,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginHorizontal: Spacing.sm,
    color: Colors.text,
    ...Typography.body,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  attachMenu: {
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    overflow: 'hidden',
    backgroundColor: Colors.glassBg,
  },
  attachMenuHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.textMuted,
    alignSelf: 'center',
    marginBottom: Spacing.lg,
  },
  attachMenuTitle: {
    ...Typography.h3,
    color: Colors.text,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  attachOptions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.lg,
  },
  attachOption: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  attachIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  attachLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  cancelButton: {
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  cancelText: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  toneAnalysis: {
    position: 'absolute',
    top: -12,
    left: Spacing.sm,
  },
  vaultContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingTop: Spacing.xxl,
  },
  vaultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  vaultTitle: {
    ...Typography.h3,
    color: Colors.text,
    fontWeight: '700',
  },
  headerAvatarPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerAvatarText: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: '600',
  },
});
