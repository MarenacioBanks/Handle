import React, { useCallback, useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { useTextGeneration } from '@fastshot/ai';
import * as Haptics from 'expo-haptics';
import { AIThinkingIndicator } from './AIThinkingIndicator';

interface SmartReplyProProps {
  conversationHistory: { role: 'user' | 'other'; content: string }[];
  onSelectReply: (reply: string) => void;
  contactName?: string;
}

interface SmartReply {
  id: string;
  text: string;
  tone: 'professional' | 'friendly' | 'brief';
  icon: keyof typeof Ionicons.glyphMap;
}

export function SmartReplyPro({
  conversationHistory,
  onSelectReply,
  contactName = 'contact',
}: SmartReplyProProps) {
  const [replies, setReplies] = useState<SmartReply[]>([]);
  const [isExpanded, setIsExpanded] = useState(true);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnims = useRef([
    new Animated.Value(50),
    new Animated.Value(50),
    new Animated.Value(50),
  ]).current;

    const { generateText, isLoading, error } = useTextGeneration();
  
    const generateSmartReplies = useCallback(async () => {
      try {
        // Build conversation context
        const context = conversationHistory
          .slice(-6)
          .map((msg) => `${msg.role === 'user' ? 'You' : contactName}: ${msg.content}`)
          .join('\n');
  
        const lastMessage = conversationHistory[conversationHistory.length - 1]?.content || '';
  
        const prompt = `Based on this conversation:
  ${context}
  
  Generate exactly 3 reply suggestions for the user responding to "${lastMessage}".
  Each reply should have a different tone:
  1. Professional/formal
  2. Friendly/casual
  3. Brief/direct
  
  Return ONLY 3 replies, one per line, no numbering, no quotes, no explanations. Keep each under 50 characters.`;
  
        const result = await generateText(prompt);
  
        if (result) {
          const lines = result
            .split('\n')
            .map((line) => line.trim())
            .filter((line) => line.length > 0 && line.length < 100)
            .slice(0, 3);
  
          const tones: ('professional' | 'friendly' | 'brief')[] = [
            'professional',
            'friendly',
            'brief',
          ];
          const icons: (keyof typeof Ionicons.glyphMap)[] = [
            'briefcase-outline',
            'happy-outline',
            'flash-outline',
          ];
  
          const smartReplies: SmartReply[] = lines.map((text, index) => ({
            id: `reply-${index}`,
            text: text.replace(/^["']|["']$/g, '').replace(/^\d+[\.\)]\s*/, ''),
            tone: tones[index] || 'friendly',
            icon: icons[index] || 'chatbubble-outline',
          }));
  
          setReplies(smartReplies);
          // Reset animations for new replies
          slideAnims.forEach((anim) => anim.setValue(50));
          fadeAnim.setValue(0);
        }
      } catch (err) {
        console.error('Error generating smart replies:', err);
      }
    }, [conversationHistory, contactName, generateText]);
  
    useEffect(() => {
      if (conversationHistory.length > 0) {
        const lastMessage = conversationHistory[conversationHistory.length - 1];
        if (lastMessage.role === 'other') {
          void generateSmartReplies();
        }
      }
    }, [conversationHistory, generateSmartReplies]);

  useEffect(() => {
    if (replies.length > 0) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();

      Animated.stagger(100, [
        Animated.timing(slideAnims[0], {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnims[1], {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnims[2], {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
}, [fadeAnim, replies, slideAnims]);

const handleSelectReply = (reply: SmartReply) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSelectReply(reply.text);
  };

  const toggleExpanded = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsExpanded(!isExpanded);
  };

  if (conversationHistory.length === 0) return null;

  const lastMessage = conversationHistory[conversationHistory.length - 1];
  if (lastMessage.role !== 'other') return null;

  return (
    <BlurView intensity={30} tint="dark" style={styles.container}>
      <TouchableOpacity style={styles.header} onPress={toggleExpanded}>
        <View style={styles.headerLeft}>
          <View style={styles.aiIconContainer}>
            <Ionicons name="sparkles" size={14} color={Colors.primary} />
          </View>
          <Text style={styles.headerTitle}>Newell AI</Text>
          <View style={styles.proBadge}>
            <Text style={styles.proBadgeText}>PRO</Text>
          </View>
        </View>
        <Ionicons
          name={isExpanded ? 'chevron-down' : 'chevron-up'}
          size={18}
          color={Colors.textSecondary}
        />
      </TouchableOpacity>

      {isExpanded && (
        <View style={styles.content}>
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <AIThinkingIndicator
                visible={true}
                variant="dots"
                size="small"
                label="Generating personalized replies..."
              />
            </View>
          ) : error ? (
            <View style={styles.errorContainer}>
              <Ionicons name="alert-circle-outline" size={20} color={Colors.error} />
              <Text style={styles.errorText}>Failed to generate replies</Text>
              <TouchableOpacity style={styles.retryButton} onPress={generateSmartReplies}>
                <Text style={styles.retryText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Animated.View style={[styles.repliesContainer, { opacity: fadeAnim }]}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.repliesScroll}
              >
                {replies.map((reply, index) => (
                  <Animated.View
                    key={reply.id}
                    style={{
                      transform: [{ translateY: slideAnims[index] || new Animated.Value(0) }],
                    }}
                  >
                    <TouchableOpacity
                      style={styles.replyButton}
                      onPress={() => handleSelectReply(reply)}
                    >
                      <View style={styles.replyIconContainer}>
                        <Ionicons name={reply.icon} size={14} color={Colors.primary} />
                      </View>
                      <Text style={styles.replyText} numberOfLines={2}>
                        {reply.text}
                      </Text>
                    </TouchableOpacity>
                  </Animated.View>
                ))}
              </ScrollView>
            </Animated.View>
          )}
        </View>
      )}
    </BlurView>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: Spacing.lg,
    marginVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.primary + '30',
    backgroundColor: Colors.glassBg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  aiIconContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    ...Typography.bodySmall,
    color: Colors.primary,
    fontWeight: '600',
  },
  proBadge: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  proBadgeText: {
    ...Typography.caption,
    fontSize: 8,
    color: Colors.background,
    fontWeight: '700',
  },
  content: {
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  errorText: {
    ...Typography.caption,
    color: Colors.error,
  },
  retryButton: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.sm,
  },
  retryText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '600',
  },
  repliesContainer: {
    marginTop: Spacing.xs,
  },
  repliesScroll: {
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  replyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
    maxWidth: 200,
    gap: Spacing.xs,
  },
  replyIconContainer: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  replyText: {
    ...Typography.bodySmall,
    color: Colors.text,
    flex: 1,
  },
});
