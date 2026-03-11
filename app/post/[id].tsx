import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { safeBack } from '@/lib/routes';
import { useState } from 'react';
import { useImageGeneration } from '@fastshot/ai';
import * as Haptics from 'expo-haptics';

interface Comment {
  id: string;
  handle: string;
  content: string;
  timestamp: Date;
  likes: number;
}

const MOCK_COMMENTS: Comment[] = [
  {
    id: '1',
    handle: '@TechEnthusiast',
    content: 'This is incredible! Can you share more details?',
    timestamp: new Date('2024-01-15T10:45:00'),
    likes: 12,
  },
  {
    id: '2',
    handle: '@DesignPro',
    content: 'Love the aesthetics! 💙',
    timestamp: new Date('2024-01-15T10:50:00'),
    likes: 8,
  },
];

export default function PostDetail() {
  const insets = useSafeAreaInsets();
  // post id is currently unused in this mock screen
  const [comment, setComment] = useState('');
  const [isLiked, setIsLiked] = useState(false);
  const [likes, setLikes] = useState(234);
  // const [showAIEnhance, setShowAIEnhance] = useState(false);

  const { generateImage, isLoading: isEnhancing } = useImageGeneration();

  const toggleLike = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsLiked(!isLiked);
    setLikes(isLiked ? likes - 1 : likes + 1);
  };

  const enhanceImage = async () => {
    // setShowAIEnhance(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      // In production, you would use the actual image
      const result = await generateImage({
        prompt: 'Abstract AI art with flowing cyan and blue waves',
        width: 1024,
        height: 1024,
      });

      if (result?.images?.[0]) {
        // Image enhanced successfully
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (error) {
      console.error('Error enhancing image:', error);
    }
  };

  const postComment = () => {
    if (comment.trim()) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setComment('');
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => safeBack()}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Post</Text>
        <TouchableOpacity>
          <Ionicons name="share-outline" size={24} color={Colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Post */}
        <View style={styles.post}>
          {/* Post Header */}
          <View style={styles.postHeader}>
            <View style={styles.postAvatar}>
              <Ionicons name="person" size={24} color={Colors.primary} />
            </View>
            <View style={styles.postInfo}>
              <Text style={styles.postHandle}>@CreativeDaily</Text>
              <Text style={styles.postTime}>2h ago</Text>
            </View>
            <TouchableOpacity>
              <Ionicons name="ellipsis-horizontal" size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Post Content */}
          <Text style={styles.postContent}>
            Exploring new frontiers in AI art. The future is here! 🎨✨
          </Text>

          {/* Hashtags */}
          <View style={styles.hashtagContainer}>
            <Text style={styles.hashtag}>#HandleCreate</Text>
            <Text style={styles.hashtag}>#AIArt</Text>
          </View>

          {/* Media Placeholder */}
          <View style={styles.mediaContainer}>
            <View style={styles.mediaPlaceholder}>
              <Ionicons name="image" size={64} color={Colors.primary} />
            </View>
          </View>

          {/* AI Enhancement */}
          <TouchableOpacity
            style={styles.aiEnhanceButton}
            onPress={enhanceImage}
            disabled={isEnhancing}
          >
            <Ionicons name="sparkles" size={16} color={Colors.primary} />
            <Text style={styles.aiEnhanceText}>
              {isEnhancing ? 'Enhancing... (10-30s)' : 'Enhance with Newell AI'}
            </Text>
          </TouchableOpacity>

          {/* Post Actions */}
          <View style={styles.postActions}>
            <TouchableOpacity style={styles.actionButton} onPress={toggleLike}>
              <Ionicons
                name={isLiked ? 'heart' : 'heart-outline'}
                size={24}
                color={isLiked ? Colors.error : Colors.textSecondary}
              />
              <Text style={[styles.actionText, isLiked && { color: Colors.error }]}>
                {likes}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionButton}>
              <Ionicons name="chatbubble-outline" size={24} color={Colors.textSecondary} />
              <Text style={styles.actionText}>45</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionButton}>
              <Ionicons name="arrow-redo-outline" size={24} color={Colors.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionButton}>
              <Ionicons name="bookmark-outline" size={24} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Comments Section */}
        <View style={styles.commentsSection}>
          <Text style={styles.commentsTitle}>COMMENTS</Text>

          {MOCK_COMMENTS.map((item) => (
            <View key={item.id} style={styles.commentItem}>
              <View style={styles.commentAvatar}>
                <Ionicons name="person" size={16} color={Colors.primary} />
              </View>
              <View style={styles.commentContent}>
                <View style={styles.commentHeader}>
                  <Text style={styles.commentHandle}>{item.handle}</Text>
                  <Text style={styles.commentTime}>
                    {item.timestamp.toLocaleTimeString('en-US', {
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
                <Text style={styles.commentText}>{item.content}</Text>
                <View style={styles.commentActions}>
                  <TouchableOpacity style={styles.commentAction}>
                    <Ionicons name="heart-outline" size={14} color={Colors.textMuted} />
                    <Text style={styles.commentActionText}>{item.likes}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.commentAction}>
                    <Text style={styles.commentActionText}>Reply</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))}
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Comment Input */}
      <View style={[styles.commentInputContainer, { paddingBottom: insets.bottom + Spacing.sm }]}>
        <View style={styles.commentInputAvatar}>
          <Ionicons name="person" size={16} color={Colors.primary} />
        </View>
        <TextInput
          style={styles.commentInput}
          placeholder="Add a comment..."
          placeholderTextColor={Colors.textMuted}
          value={comment}
          onChangeText={setComment}
        />
        <TouchableOpacity onPress={postComment} disabled={!comment.trim()}>
          <Ionicons
            name="send"
            size={24}
            color={comment.trim() ? Colors.primary : Colors.textMuted}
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
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  post: {
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  postAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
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
  },
  mediaContainer: {
    marginBottom: Spacing.md,
  },
  mediaPlaceholder: {
    width: '100%',
    height: 300,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiEnhanceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceLight,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  aiEnhanceText: {
    ...Typography.bodySmall,
    color: Colors.primary,
    marginLeft: Spacing.xs,
    fontWeight: '600',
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
  commentsSection: {
    padding: Spacing.lg,
  },
  commentsTitle: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: Spacing.md,
  },
  commentItem: {
    flexDirection: 'row',
    marginBottom: Spacing.lg,
  },
  commentAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.sm,
  },
  commentContent: {
    flex: 1,
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  commentHandle: {
    ...Typography.bodySmall,
    color: Colors.text,
    fontWeight: '600',
  },
  commentTime: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  commentText: {
    ...Typography.bodySmall,
    color: Colors.text,
    lineHeight: 20,
    marginBottom: Spacing.xs,
  },
  commentActions: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  commentAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  commentActionText: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  commentInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.background,
  },
  commentInputAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.sm,
  },
  commentInput: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginRight: Spacing.sm,
    color: Colors.text,
    ...Typography.body,
  },
});
