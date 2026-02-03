import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, useRef, useEffect } from 'react';
import { useTextGeneration } from '@fastshot/ai';
import * as Haptics from 'expo-haptics';

interface ChatMessage {
  id: string;
  content: string;
  sender: 'user' | 'other';
  timestamp: Date;
}

const MOCK_MESSAGES: ChatMessage[] = [
  {
    id: '1',
    content: 'Hey! Did you see the new design mockups?',
    sender: 'other',
    timestamp: new Date('2024-01-15T08:30:00'),
  },
  {
    id: '2',
    content: 'Yes! The cyan accent is really nice',
    sender: 'user',
    timestamp: new Date('2024-01-15T08:31:00'),
  },
  {
    id: '3',
    content: 'What do you think of the new color palette?',
    sender: 'other',
    timestamp: new Date('2024-01-15T08:33:00'),
  },
];

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams();
  const [messages, setMessages] = useState<ChatMessage[]>(MOCK_MESSAGES);
  const [inputText, setInputText] = useState('');
  const [smartReplies, setSmartReplies] = useState<string[]>([]);
  const flatListRef = useRef<FlatList>(null);

  const { generateText, isLoading: isGeneratingReplies } = useTextGeneration();

  // Generate smart replies when new message arrives
  useEffect(() => {
    if (messages.length > 0) {
      const lastMessage = messages[messages.length - 1];
      if (lastMessage.sender === 'other') {
        generateSmartReplies(lastMessage.content);
      }
    }
  }, [messages]);

  const generateSmartReplies = async (messageContent: string) => {
    try {
      const result = await generateText(
        `Generate 3 short, contextual reply suggestions (max 8 words each) for this message: "${messageContent}". Return only the replies, separated by newlines, no numbering or formatting.`
      );

      if (result) {
        const replies = result
          .split('\n')
          .filter((r) => r.trim())
          .slice(0, 3);
        setSmartReplies(replies);
      }
    } catch (error) {
      console.error('Error generating smart replies:', error);
    }
  };

  const sendMessage = () => {
    if (inputText.trim()) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      const newMessage: ChatMessage = {
        id: Date.now().toString(),
        content: inputText.trim(),
        sender: 'user',
        timestamp: new Date(),
      };

      setMessages([...messages, newMessage]);
      setInputText('');
      setSmartReplies([]);

      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  };

  const handleSmartReply = (reply: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setInputText(reply);
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => (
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
        <Text
          style={[
            styles.messageText,
            item.sender === 'user' ? styles.userText : styles.otherText,
          ]}
        >
          {item.content}
        </Text>
        <Text
          style={[
            styles.messageTime,
            item.sender === 'user' ? styles.userTime : styles.otherTime,
          ]}
        >
          {item.timestamp.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
          })}
        </Text>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>

        <View style={styles.headerInfo}>
          <View style={styles.headerAvatar}>
            <Ionicons name="person" size={20} color={Colors.primary} />
          </View>
          <View>
            <Text style={styles.headerTitle}>@AlexM</Text>
            <Text style={styles.headerStatus}>Active now</Text>
          </View>
        </View>

        <TouchableOpacity>
          <Ionicons name="call-outline" size={24} color={Colors.text} />
        </TouchableOpacity>
        <TouchableOpacity style={{ marginLeft: Spacing.md }}>
          <Ionicons name="videocam-outline" size={24} color={Colors.text} />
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

      {/* Smart Replies - AI Powered */}
      {smartReplies.length > 0 && (
        <View style={styles.smartRepliesContainer}>
          <View style={styles.smartRepliesHeader}>
            <Ionicons name="sparkles" size={14} color={Colors.primary} />
            <Text style={styles.smartRepliesLabel}>Newell AI</Text>
          </View>
          <View style={styles.smartReplies}>
            {smartReplies.map((reply, index) => (
              <TouchableOpacity
                key={index}
                style={styles.smartReplyButton}
                onPress={() => handleSmartReply(reply)}
              >
                <Text style={styles.smartReplyText}>{reply}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Input */}
      <View style={[styles.inputContainer, { paddingBottom: insets.bottom + Spacing.sm }]}>
        <TouchableOpacity style={styles.inputButton}>
          <Ionicons name="add-circle-outline" size={24} color={Colors.primary} />
        </TouchableOpacity>

        <TextInput
          style={styles.input}
          placeholder="Message..."
          placeholderTextColor={Colors.textMuted}
          value={inputText}
          onChangeText={setInputText}
          multiline
        />

        <TouchableOpacity style={styles.inputButton} onPress={sendMessage}>
          <Ionicons
            name="send"
            size={24}
            color={inputText.trim() ? Colors.primary : Colors.textMuted}
          />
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
  smartRepliesContainer: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  smartRepliesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  smartRepliesLabel: {
    ...Typography.caption,
    color: Colors.primary,
    marginLeft: Spacing.xs,
    fontWeight: '600',
  },
  smartReplies: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  smartReplyButton: {
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  smartReplyText: {
    ...Typography.bodySmall,
    color: Colors.primary,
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
    paddingVertical: Spacing.sm,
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
});
