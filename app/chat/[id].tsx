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
  Image,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, useRef, useEffect } from 'react';
import { useTextGeneration } from '@fastshot/ai';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { BlurView } from 'expo-blur';
import { SmartReplyPro } from '@/components/ai/SmartReplyPro';
import { VoiceMessageBubble } from '@/components/ai/VoiceMessageBubble';
import { ImageScanner } from '@/components/ai/ImageScanner';
import { AIThinkingIndicator } from '@/components/ai/AIThinkingIndicator';
import { ToneAnalysisBadge } from '@/components/tactical/ToneAnalysisBadge';
import { MediaVault } from '@/components/tactical/MediaVault';

interface ChatMessage {
  id: string;
  content: string;
  sender: 'user' | 'other';
  timestamp: Date;
  type: 'text' | 'voice' | 'image';
  mediaUri?: string;
  voiceDuration?: number;
}

const MOCK_MESSAGES: ChatMessage[] = [
  {
    id: '1',
    content: 'Hey! Did you see the new design mockups?',
    sender: 'other',
    timestamp: new Date('2024-01-15T08:30:00'),
    type: 'text',
  },
  {
    id: '2',
    content: 'Yes! The cyan accent is really nice',
    sender: 'user',
    timestamp: new Date('2024-01-15T08:31:00'),
    type: 'text',
  },
  {
    id: '3',
    content: "So, you said you had thoughts on how to improve the new color palette?",
    sender: 'other',
    timestamp: new Date('2024-01-15T08:32:00'),
    type: 'text',
  },
  {
    id: '4',
    content: "Seed: What do you think of the new color palette?",
    sender: 'other',
    timestamp: new Date('2024-01-15T08:33:00'),
    type: 'text',
  },
  {
    id: '5',
    content: 'What do you think of the new color palette?',
    sender: 'user',
    timestamp: new Date('2024-01-15T08:33:30'),
    type: 'text',
  },
];

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams();
  const [messages, setMessages] = useState<ChatMessage[]>(MOCK_MESSAGES);
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [showMediaVault, setShowMediaVault] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  const recordingPulse = useRef(new Animated.Value(1)).current;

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
  }, [isRecording]);

  const sendMessage = (text?: string) => {
    const messageText = text || inputText.trim();
    if (messageText) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      const newMessage: ChatMessage = {
        id: Date.now().toString(),
        content: messageText,
        sender: 'user',
        timestamp: new Date(),
        type: 'text',
      };

      setMessages([...messages, newMessage]);
      setInputText('');

      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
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

  const handleStopRecording = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setIsRecording(false);

    // Simulate adding a voice message
    const voiceMessage: ChatMessage = {
      id: Date.now().toString(),
      content: '',
      sender: 'user',
      timestamp: new Date(),
      type: 'voice',
      mediaUri: 'mock-voice-uri',
      voiceDuration: Math.floor(Math.random() * 30) + 5,
    };

    setMessages([...messages, voiceMessage]);

    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const handleImagePick = async () => {
    setShowAttachMenu(false);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const imageMessage: ChatMessage = {
        id: Date.now().toString(),
        content: '',
        sender: 'user',
        timestamp: new Date(),
        type: 'image',
        mediaUri: result.assets[0].uri,
      };

      setMessages([...messages, imageMessage]);

      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  };

  const handleCameraCapture = async () => {
    setShowAttachMenu(false);
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const imageMessage: ChatMessage = {
        id: Date.now().toString(),
        content: '',
        sender: 'user',
        timestamp: new Date(),
        type: 'image',
        mediaUri: result.assets[0].uri,
      };

      setMessages([...messages, imageMessage]);

      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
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
            console.log('Action selected:', action);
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
  };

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
        <TouchableOpacity style={{ marginLeft: Spacing.sm }}>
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
          onChangeText={setInputText}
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
            conversationId={id as string}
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
});
