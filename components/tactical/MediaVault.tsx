import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Modal,
  Dimensions,
  Animated,
  Alert,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useState, useRef, useEffect } from 'react';
import * as Haptics from 'expo-haptics';
import { useImageAnalysis } from '@fastshot/ai';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_COLUMNS = 3;
const ITEM_SIZE = (SCREEN_WIDTH - Spacing.lg * 4) / GRID_COLUMNS;

interface MediaItem {
  id: string;
  uri: string;
  type: 'image' | 'document' | 'link';
  timestamp: Date;
  caption?: string;
  selfDestruct?: boolean;
  viewed?: boolean;
}

interface MediaVaultProps {
  conversationId: string;
  mediaItems: MediaItem[];
  onMediaSelect?: (item: MediaItem) => void;
}

export function MediaVault({ conversationId, mediaItems, onMediaSelect }: MediaVaultProps) {
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [isGeneratingCaption, setIsGeneratingCaption] = useState(false);
  const [captionedItems, setCaptionedItems] = useState<Record<string, string>>({});

  const scanLineAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0.3)).current;

  const { analyzeImage } = useImageAnalysis();

  useEffect(() => {
    // Scan line animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Glow animation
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
  }, [glowAnim, scanLineAnim]);

  const generateAICaption = async (item: MediaItem) => {
    if (item.type !== 'image') return;

    setIsGeneratingCaption(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const result = await analyzeImage({
        imageUrl: item.uri,
        prompt: 'Generate a short tactical description of this image in 5-7 words. Focus on key objects, actions, or context.',
      });

      const caption = result || 'Classified intel captured';

      setCaptionedItems(prev => ({
        ...prev,
        [item.id]: caption,
      }));

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error('Failed to generate caption:', error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsGeneratingCaption(false);
    }
  };

  const handleMediaPress = (item: MediaItem) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (item.selfDestruct && item.viewed) {
      Alert.alert(
        'Self-Destructed',
        'This intel has been wiped from secure storage.',
        [{ text: 'Understood', style: 'default' }]
      );
      return;
    }

    setSelectedMedia(item);
    onMediaSelect?.(item);

    // If self-destruct is enabled, mark as viewed
    if (item.selfDestruct && !item.viewed) {
      setTimeout(() => {
        item.viewed = true;
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        Alert.alert(
          'Intel Wiped',
          'This media has been removed from secure cache.',
          [{ text: 'Roger', style: 'default' }]
        );
        setSelectedMedia(null);
      }, 5000); // Auto-close after 5 seconds
    }
  };

  const getMediaIcon = (type: string) => {
    switch (type) {
      case 'document':
        return 'document-text';
      case 'link':
        return 'link';
      default:
        return 'image';
    }
  };

  const renderMediaItem = ({ item }: { item: MediaItem }) => {
    const caption = captionedItems[item.id] || item.caption;
    const isDestroyed = item.selfDestruct && item.viewed;

    return (
      <TouchableOpacity
        style={styles.mediaItem}
        onPress={() => handleMediaPress(item)}
        onLongPress={() => generateAICaption(item)}
        disabled={isDestroyed}
      >
        <View style={styles.mediaContainer}>
          {isDestroyed ? (
            <BlurView intensity={50} tint="dark" style={styles.destroyedOverlay}>
              <Ionicons name="ban" size={32} color={Colors.error} />
              <Text style={styles.destroyedText}>WIPED</Text>
            </BlurView>
          ) : item.type === 'image' ? (
            <Image source={{ uri: item.uri }} style={styles.mediaImage} />
          ) : (
            <View style={styles.mediaPlaceholder}>
              <Ionicons
                name={getMediaIcon(item.type) as any}
                size={32}
                color={Colors.primary}
              />
            </View>
          )}

          {/* Scan line effect */}
          <Animated.View
            style={[
              styles.scanLine,
              {
                transform: [
                  {
                    translateY: scanLineAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, ITEM_SIZE],
                    }),
                  },
                ],
                opacity: scanLineAnim.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [0, 0.5, 0],
                }),
              },
            ]}
          />

          {/* Self-destruct indicator */}
          {item.selfDestruct && !isDestroyed && (
            <Animated.View
              style={[
                styles.selfDestructBadge,
                { opacity: glowAnim },
              ]}
            >
              <Ionicons name="timer" size={12} color={Colors.error} />
            </Animated.View>
          )}

          {/* AI Caption badge */}
          {caption && !isDestroyed && (
            <View style={styles.captionBadge}>
              <Ionicons name="sparkles" size={10} color={Colors.primary} />
            </View>
          )}
        </View>

        {caption && !isDestroyed && (
          <Text style={styles.mediaCaption} numberOfLines={2}>
            {caption}
          </Text>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Ionicons name="shield-checkmark" size={20} color={Colors.securityGreen} />
          <Text style={styles.headerTitle}>SECURE VAULT</Text>
        </View>
        <View style={styles.mediaCount}>
          <Text style={styles.mediaCountText}>{mediaItems.length}</Text>
        </View>
      </View>

      <FlatList
        data={mediaItems}
        renderItem={renderMediaItem}
        keyExtractor={(item) => item.id}
        numColumns={GRID_COLUMNS}
        contentContainerStyle={styles.grid}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="folder-open-outline" size={48} color={Colors.textMuted} />
            <Text style={styles.emptyText}>No mission files yet</Text>
            <Text style={styles.emptyHint}>
              Share images and documents to build your tactical archive
            </Text>
          </View>
        }
      />

      {/* Full-screen media viewer */}
      <Modal
        visible={!!selectedMedia}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedMedia(null)}
      >
        <View style={styles.modalContainer}>
          <BlurView intensity={80} tint="dark" style={styles.modalBlur}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>MISSION FILE</Text>
              <TouchableOpacity
                onPress={() => setSelectedMedia(null)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={28} color={Colors.text} />
              </TouchableOpacity>
            </View>

            {selectedMedia?.type === 'image' && (
              <Image
                source={{ uri: selectedMedia.uri }}
                style={styles.fullImage}
                resizeMode="contain"
              />
            )}

            {selectedMedia?.selfDestruct && !selectedMedia?.viewed && (
              <Animated.View
                style={[
                  styles.selfDestructWarning,
                  { opacity: glowAnim },
                ]}
              >
                <Ionicons name="warning" size={20} color={Colors.error} />
                <Text style={styles.selfDestructText}>
                  Self-destruct enabled • Viewing once
                </Text>
              </Animated.View>
            )}

            {captionedItems[selectedMedia?.id || ''] && (
              <View style={styles.fullCaption}>
                <Ionicons name="sparkles" size={16} color={Colors.primary} />
                <Text style={styles.fullCaptionText}>
                  {captionedItems[selectedMedia?.id || '']}
                </Text>
              </View>
            )}
          </BlurView>
        </View>
      </Modal>

      {isGeneratingCaption && (
        <View style={styles.captionLoader}>
          <BlurView intensity={40} tint="dark" style={styles.loaderBlur}>
            <Animated.View style={{ opacity: glowAnim }}>
              <Ionicons name="sparkles" size={24} color={Colors.primary} />
            </Animated.View>
            <Text style={styles.loaderText}>Generating tactical description...</Text>
          </BlurView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  headerTitle: {
    ...Typography.body,
    color: Colors.securityGreen,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  mediaCount: {
    backgroundColor: Colors.primary + '20',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
  },
  mediaCountText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
  },
  grid: {
    padding: Spacing.lg,
  },
  mediaItem: {
    width: ITEM_SIZE,
    marginRight: Spacing.sm,
    marginBottom: Spacing.md,
  },
  mediaContainer: {
    width: ITEM_SIZE,
    height: ITEM_SIZE,
    borderRadius: BorderRadius.sm,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  mediaPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.surfaceLight,
  },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 4,
  },
  selfDestructBadge: {
    position: 'absolute',
    top: Spacing.xs,
    right: Spacing.xs,
    backgroundColor: Colors.error + 'CC',
    borderRadius: BorderRadius.full,
    padding: Spacing.xs,
  },
  captionBadge: {
    position: 'absolute',
    top: Spacing.xs,
    left: Spacing.xs,
    backgroundColor: Colors.primary + 'CC',
    borderRadius: BorderRadius.full,
    padding: Spacing.xs,
  },
  destroyedOverlay: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.glassBg,
  },
  destroyedText: {
    ...Typography.caption,
    color: Colors.error,
    fontWeight: '700',
    marginTop: Spacing.xs,
  },
  mediaCaption: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
    lineHeight: 14,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl * 2,
  },
  emptyText: {
    ...Typography.body,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginTop: Spacing.md,
  },
  emptyHint: {
    ...Typography.caption,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: Spacing.xs,
    maxWidth: 240,
  },
  modalContainer: {
    flex: 1,
  },
  modalBlur: {
    flex: 1,
    backgroundColor: Colors.background + 'F0',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    paddingTop: Spacing.xxl,
  },
  modalTitle: {
    ...Typography.h3,
    color: Colors.text,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  closeButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullImage: {
    flex: 1,
    width: '100%',
  },
  selfDestructWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.error + '20',
    borderWidth: 1,
    borderColor: Colors.error + '40',
    marginHorizontal: Spacing.lg,
    marginVertical: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  selfDestructText: {
    ...Typography.bodySmall,
    color: Colors.error,
    fontWeight: '600',
  },
  fullCaption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  fullCaptionText: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
  },
  captionLoader: {
    position: 'absolute',
    bottom: Spacing.xxl,
    left: Spacing.lg,
    right: Spacing.lg,
  },
  loaderBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
  },
  loaderText: {
    ...Typography.bodySmall,
    color: Colors.text,
    fontWeight: '600',
  },
});
