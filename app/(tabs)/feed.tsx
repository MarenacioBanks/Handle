import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Animated,
  Modal,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useState, useRef, useEffect } from 'react';
import { useTextGeneration } from '@fastshot/ai';
import * as Haptics from 'expo-haptics';
import { AIThinkingIndicator } from '@/components/ai/AIThinkingIndicator';
import type { Post } from '@/types';

const MOCK_POSTS: Post[] = [
  {
    id: '1',
    handle: '@CreativeDaily',
    content: 'Exploring new frontiers in AI art. The future is here! 🎨✨',
    timestamp: new Date('2024-01-15T10:30:00'),
    likes: 234,
    comments: 45,
    hashtags: ['#HandleCreate', '#AIArt'],
  },
  {
    id: '2',
    handle: '@StartupLife',
    content:
      'Update in a new hart -iner funding removed to development and ineak hnarshhnnyneaatl businessay otrepnering pneretionl connmention.',
    timestamp: new Date('2024-01-15T09:15:00'),
    likes: 189,
    comments: 23,
    hashtags: ['#Startup', '#Tech'],
  },
  {
    id: '3',
    handle: '@TechReview',
    content: 'Just tested the new Handle app. Communication reimagined! 🚀',
    timestamp: new Date('2024-01-15T08:45:00'),
    likes: 567,
    comments: 89,
    hashtags: ['#TechReview', '#Handle'],
  },
];

export default function Feed() {
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [showAIModal, setShowAIModal] = useState(false);
  const [enhancedContent, setEnhancedContent] = useState<string | null>(null);

  const glowAnim = useRef(new Animated.Value(0.3)).current;

  const { generateText, isLoading: isEnhancing } = useTextGeneration();

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 0.8,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0.3,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const handleEnhanceWithAI = async (post: Post) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSelectedPost(post);
    setShowAIModal(true);
    setEnhancedContent(null);

    try {
      const result = await generateText(
        `Enhance this social media post to be more engaging and professional while keeping the same meaning. Add relevant emojis and suggest better hashtags:

Original: "${post.content}"
Hashtags: ${post.hashtags.join(', ')}

Return only the enhanced post content with new hashtags on a new line. Keep it under 280 characters.`
      );

      if (result) {
        setEnhancedContent(result);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (error) {
      console.error('Enhancement error:', error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const renderPost = ({ item }: { item: Post }) => (
    <TouchableOpacity
      style={styles.postCard}
      onPress={() => router.push(`/post/${item.id}`)}
    >
      {/* Post Header */}
      <View style={styles.postHeader}>
        <View style={styles.postAvatar}>
          <Ionicons name="person" size={20} color={Colors.primary} />
        </View>
        <View style={styles.postInfo}>
          <Text style={styles.postHandle}>{item.handle}</Text>
          <Text style={styles.postTime}>
            {item.timestamp.toLocaleTimeString('en-US', {
              hour: 'numeric',
              minute: '2-digit',
            })}
          </Text>
        </View>
        <TouchableOpacity>
          <Ionicons name="ellipsis-horizontal" size={20} color={Colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Post Content */}
      <Text style={styles.postContent}>{item.content}</Text>

      {/* Hashtags */}
      <View style={styles.hashtagContainer}>
        {item.hashtags.map((tag, index) => (
          <Text key={index} style={styles.hashtag}>
            {tag}
          </Text>
        ))}
      </View>

      {/* Post Actions */}
      <View style={styles.postActions}>
        <TouchableOpacity style={styles.actionButton}>
          <Ionicons name="heart-outline" size={20} color={Colors.textSecondary} />
          <Text style={styles.actionText}>{item.likes}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton}>
          <Ionicons name="chatbubble-outline" size={20} color={Colors.textSecondary} />
          <Text style={styles.actionText}>{item.comments}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton}>
          <Ionicons name="arrow-redo-outline" size={20} color={Colors.textSecondary} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton}>
          <Ionicons name="bookmark-outline" size={20} color={Colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* AI Enhancement Button */}
      <TouchableOpacity
        style={styles.aiEnhanceButton}
        onPress={() => handleEnhanceWithAI(item)}
      >
        <Ionicons name="sparkles" size={16} color={Colors.primary} />
        <Text style={styles.aiEnhanceText}>Enhance with AI</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>The Handle Stream</Text>
        <TouchableOpacity>
          <Ionicons name="add-circle-outline" size={24} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={Colors.textMuted} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search posts, #hashtags..."
          placeholderTextColor={Colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Feed List */}
      <FlatList
        data={MOCK_POSTS}
        renderItem={renderPost}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      {/* AI Enhancement Modal */}
      <Modal
        visible={showAIModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAIModal(false)}
      >
        <View style={styles.modalOverlay}>
          <BlurView intensity={80} tint="dark" style={styles.aiModal}>
            <View style={styles.aiModalHandle} />

            <View style={styles.aiModalHeader}>
              <View style={styles.aiModalTitleRow}>
                <Animated.View
                  style={[
                    styles.aiIconGlow,
                    { opacity: glowAnim },
                  ]}
                />
                <View style={styles.aiIconContainer}>
                  <Ionicons name="sparkles" size={20} color={Colors.primary} />
                </View>
                <Text style={styles.aiModalTitle}>Newell AI Enhancement</Text>
              </View>
              <TouchableOpacity onPress={() => setShowAIModal(false)}>
                <Ionicons name="close-circle" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Original Content */}
            <View style={styles.contentSection}>
              <Text style={styles.contentLabel}>ORIGINAL</Text>
              <View style={styles.contentBox}>
                <Text style={styles.contentText}>{selectedPost?.content}</Text>
                <Text style={styles.hashtagsText}>
                  {selectedPost?.hashtags.join(' ')}
                </Text>
              </View>
            </View>

            {/* Enhanced Content */}
            <View style={styles.contentSection}>
              <Text style={styles.contentLabel}>ENHANCED</Text>
              <View style={[styles.contentBox, styles.enhancedBox]}>
                {isEnhancing ? (
                  <AIThinkingIndicator
                    visible={true}
                    variant="dots"
                    size="medium"
                    label="Enhancing content..."
                  />
                ) : enhancedContent ? (
                  <Text style={styles.enhancedText}>{enhancedContent}</Text>
                ) : (
                  <Text style={styles.placeholderText}>
                    AI-enhanced version will appear here
                  </Text>
                )}
              </View>
            </View>

            {/* Actions */}
            <View style={styles.aiModalActions}>
              <TouchableOpacity
                style={styles.regenerateButton}
                onPress={() => selectedPost && handleEnhanceWithAI(selectedPost)}
                disabled={isEnhancing}
              >
                <Ionicons
                  name="refresh"
                  size={18}
                  color={isEnhancing ? Colors.textMuted : Colors.primary}
                />
                <Text
                  style={[
                    styles.regenerateText,
                    isEnhancing && styles.disabledText,
                  ]}
                >
                  Regenerate
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.useButton,
                  (!enhancedContent || isEnhancing) && styles.useButtonDisabled,
                ]}
                disabled={!enhancedContent || isEnhancing}
                onPress={() => {
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  setShowAIModal(false);
                }}
              >
                <Ionicons
                  name="checkmark-circle"
                  size={18}
                  color={enhancedContent && !isEnhancing ? Colors.background : Colors.textMuted}
                />
                <Text
                  style={[
                    styles.useButtonText,
                    (!enhancedContent || isEnhancing) && styles.disabledText,
                  ]}
                >
                  Use Enhanced
                </Text>
              </TouchableOpacity>
            </View>
          </BlurView>
        </View>
      </Modal>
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
    ...Typography.h2,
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
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  postCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  postAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  postInfo: {
    flex: 1,
  },
  postHandle: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 2,
  },
  postTime: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  postContent: {
    ...Typography.body,
    color: Colors.text,
    lineHeight: 24,
    marginBottom: Spacing.md,
  },
  hashtagContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: Spacing.md,
  },
  hashtag: {
    ...Typography.bodySmall,
    color: Colors.primary,
    marginRight: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  postActions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: Spacing.lg,
  },
  actionText: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    marginLeft: Spacing.xs,
  },
  aiEnhanceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceLight,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  aiEnhanceText: {
    ...Typography.bodySmall,
    color: Colors.primary,
    marginLeft: Spacing.xs,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  aiModal: {
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    overflow: 'hidden',
    backgroundColor: Colors.glassBg,
  },
  aiModalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.textMuted,
    alignSelf: 'center',
    marginBottom: Spacing.lg,
  },
  aiModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  aiModalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  aiIconGlow: {
    position: 'absolute',
    left: -4,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
  },
  aiIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiModalTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  contentSection: {
    marginBottom: Spacing.lg,
  },
  contentLabel: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: Spacing.sm,
  },
  contentBox: {
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  enhancedBox: {
    borderColor: Colors.primary + '40',
    minHeight: 100,
    justifyContent: 'center',
  },
  contentText: {
    ...Typography.body,
    color: Colors.text,
    lineHeight: 22,
    marginBottom: Spacing.sm,
  },
  hashtagsText: {
    ...Typography.bodySmall,
    color: Colors.primary,
  },
  enhancedText: {
    ...Typography.body,
    color: Colors.text,
    lineHeight: 22,
  },
  placeholderText: {
    ...Typography.bodySmall,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  aiModalActions: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  regenerateButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  regenerateText: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: '600',
  },
  useButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.primary,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  useButtonDisabled: {
    backgroundColor: Colors.surfaceLight,
  },
  useButtonText: {
    ...Typography.body,
    color: Colors.background,
    fontWeight: '600',
  },
  disabledText: {
    color: Colors.textMuted,
  },
});
