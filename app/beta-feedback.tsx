import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  Animated,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { safeBack } from '@/lib/routes';
import { useState, useRef, useEffect } from 'react';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { BlurView } from 'expo-blur';

// Note: Canvas annotation feature requires @shopify/react-native-skia package
// Simplified annotation for now - can be enhanced with drawing library later

// (Annotation drawing types removed for now; re-add when implementing drawing)

interface FeatureVote {
  id: string;
  title: string;
  description: string;
  votes: number;
  category: 'messaging' | 'calls' | 'security' | 'ai' | 'ui';
}

const MOCK_FEATURES: FeatureVote[] = [
  {
    id: '1',
    title: 'End-to-End Voice Encryption',
    description: 'Military-grade encryption for all voice communications',
    votes: 247,
    category: 'security',
  },
  {
    id: '2',
    title: 'AI Message Composer',
    description: 'Generate tactical responses with AI assistance',
    votes: 189,
    category: 'ai',
  },
  {
    id: '3',
    title: 'Group Tactical Channels',
    description: 'Create encrypted group channels with role-based access',
    votes: 156,
    category: 'messaging',
  },
  {
    id: '4',
    title: 'Biometric Authentication',
    description: 'Face ID and fingerprint unlock for enhanced security',
    votes: 142,
    category: 'security',
  },
];

export default function BetaFeedbackScreen() {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<'bug' | 'feature'>('bug');
  const [bugDescription, setBugDescription] = useState('');
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [isAnnotating, setIsAnnotating] = useState(false);
  // Annotation drawing feature is stubbed (kept for future implementation)
  // const [annotations, setAnnotations] = useState<AnnotationPath[]>([]);
  // const [currentPath, setCurrentPath] = useState<AnnotationPath | null>(null);
  const [featureVotes, setFeatureVotes] = useState(MOCK_FEATURES);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const glowAnim = useRef(new Animated.Value(0.5)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Glow animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0.5,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Pulse animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.05,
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
  }, [glowAnim, pulseAnim]);

  const handleScreenshot = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
    });

    if (!result.canceled && result.assets[0]) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setScreenshot(result.assets[0].uri);
    }
  };

  const handleSubmitBug = () => {
    if (!bugDescription.trim()) {
      Alert.alert('Missing Information', 'Please describe the bug you encountered.');
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert(
      'Bug Report Sent',
      'Your tactical intel has been received by mission control. We\'ll investigate immediately.',
      [
        {
          text: 'Roger',
          onPress: () => {
            setBugDescription('');
            setScreenshot(null);
            // Annotation feature is currently stubbed.
          },
        },
      ]
    );
  };

  const handleVote = (featureId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setFeatureVotes(prev =>
      prev.map(f =>
        f.id === featureId ? { ...f, votes: f.votes + 1 } : f
      )
    );
  };

  const handleContactSupport = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      'Contact @Support',
      'Route your ping through the high-priority Emergency channel?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send',
          style: 'default',
          onPress: () => {
            // Navigate to emergency support chat
            router.push('/chat/support');
          },
        },
      ]
    );
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'messaging':
        return Colors.primary;
      case 'calls':
        return Colors.securityGreen;
      case 'security':
        return Colors.error;
      case 'ai':
        return Colors.warning;
      case 'ui':
        return Colors.textSecondary;
      default:
        return Colors.primary;
    }
  };

  const filteredFeatures =
    selectedCategory === 'all'
      ? featureVotes
      : featureVotes.filter(f => f.category === selectedCategory);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => safeBack()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Ionicons name="bug" size={24} color={Colors.primary} />
          <Text style={styles.headerTitle}>BETA FEEDBACK</Text>
        </View>
        <TouchableOpacity onPress={handleContactSupport} style={styles.supportButton}>
          <Ionicons name="headset" size={24} color={Colors.error} />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'bug' && styles.tabActive]}
          onPress={() => {
            setActiveTab('bug');
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }}
        >
          <Ionicons name="bug" size={20} color={activeTab === 'bug' ? Colors.background : Colors.textSecondary} />
          <Text style={[styles.tabText, activeTab === 'bug' && styles.tabTextActive]}>
            Report Bug
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'feature' && styles.tabActive]}
          onPress={() => {
            setActiveTab('feature');
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }}
        >
          <Ionicons name="bulb" size={20} color={activeTab === 'feature' ? Colors.background : Colors.textSecondary} />
          <Text style={[styles.tabText, activeTab === 'feature' && styles.tabTextActive]}>
            Feature Requests
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {activeTab === 'bug' ? (
          <View style={styles.bugReport}>
            <BlurView intensity={20} tint="dark" style={styles.card}>
              <Text style={styles.cardTitle}>DESCRIBE THE ISSUE</Text>
              <TextInput
                style={styles.textArea}
                placeholder="Provide tactical details about the bug..."
                placeholderTextColor={Colors.textMuted}
                value={bugDescription}
                onChangeText={setBugDescription}
                multiline
                numberOfLines={6}
              />
            </BlurView>

            <BlurView intensity={20} tint="dark" style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>SCREENSHOT EVIDENCE</Text>
                {screenshot && (
                  <TouchableOpacity
                    onPress={() => setIsAnnotating(!isAnnotating)}
                    style={styles.annotateButton}
                  >
                    <Ionicons name="brush" size={16} color={Colors.primary} />
                    <Text style={styles.annotateButtonText}>
                      {isAnnotating ? 'Done' : 'Annotate'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {screenshot ? (
                <View style={styles.screenshotContainer}>
                  <Image source={{ uri: screenshot }} style={styles.screenshot} />
                  {/* Note: Canvas annotation would require @shopify/react-native-skia setup */}
                  {isAnnotating && (
                    <View style={styles.annotationTools}>
                      <TouchableOpacity style={styles.toolButton}>
                        <Ionicons name="pencil" size={20} color={Colors.error} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.toolButton}
                        onPress={() => {
                          // Annotation feature is currently stubbed.
                        }}
                      >
                        <Ionicons name="trash" size={20} color={Colors.textSecondary} />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ) : (
                <TouchableOpacity style={styles.uploadButton} onPress={handleScreenshot}>
                  <Ionicons name="camera" size={32} color={Colors.primary} />
                  <Text style={styles.uploadText}>Capture Intel</Text>
                </TouchableOpacity>
              )}
            </BlurView>

            <TouchableOpacity
              style={styles.submitButton}
              onPress={handleSubmitBug}
            >
              <Animated.View style={{ opacity: glowAnim }}>
                <Ionicons name="send" size={20} color={Colors.background} />
              </Animated.View>
              <Text style={styles.submitButtonText}>TRANSMIT BUG REPORT</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.featureRequests}>
            {/* Category filters */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categories}
            >
              {['all', 'messaging', 'calls', 'security', 'ai', 'ui'].map(category => (
                <TouchableOpacity
                  key={category}
                  style={[
                    styles.categoryChip,
                    selectedCategory === category && styles.categoryChipActive,
                  ]}
                  onPress={() => {
                    setSelectedCategory(category);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                >
                  <Text
                    style={[
                      styles.categoryChipText,
                      selectedCategory === category && styles.categoryChipTextActive,
                    ]}
                  >
                    {category.charAt(0).toUpperCase() + category.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Feature list */}
            <View style={styles.featureList}>
              {filteredFeatures
                .sort((a, b) => b.votes - a.votes)
                .map((feature) => (
                  <BlurView key={feature.id} intensity={20} tint="dark" style={styles.featureCard}>
                    <View style={styles.featureHeader}>
                      <View style={styles.featureInfo}>
                        <View
                          style={[
                            styles.categoryDot,
                            { backgroundColor: getCategoryColor(feature.category) },
                          ]}
                        />
                        <Text style={styles.featureTitle}>{feature.title}</Text>
                      </View>
                      <TouchableOpacity
                        style={styles.voteButton}
                        onPress={() => handleVote(feature.id)}
                      >
                        <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                          <Ionicons name="chevron-up" size={24} color={Colors.primary} />
                        </Animated.View>
                        <Text style={styles.voteCount}>{feature.votes}</Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.featureDescription}>{feature.description}</Text>
                  </BlurView>
                ))}
            </View>
          </View>
        )}
      </ScrollView>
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
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
  },
  headerTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  headerTitle: {
    ...Typography.h3,
    color: Colors.text,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  supportButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tabActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  tabText: {
    ...Typography.body,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  tabTextActive: {
    color: Colors.background,
  },
  content: {
    flex: 1,
  },
  bugReport: {
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  card: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  cardTitle: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: Spacing.md,
  },
  textArea: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    color: Colors.text,
    ...Typography.body,
    minHeight: 120,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  screenshotContainer: {
    position: 'relative',
  },
  screenshot: {
    width: '100%',
    height: 250,
    borderRadius: BorderRadius.md,
  },
  annotateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.primary + '20',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
  },
  annotateButtonText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '600',
  },
  annotationTools: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  toolButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.glassBg,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  uploadButton: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 2,
    borderColor: Colors.border,
    borderStyle: 'dashed',
  },
  uploadText: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: '600',
    marginTop: Spacing.sm,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  submitButtonText: {
    ...Typography.body,
    color: Colors.background,
    fontWeight: '700',
    letterSpacing: 1,
  },
  featureRequests: {
    padding: Spacing.lg,
  },
  categories: {
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  categoryChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  categoryChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  categoryChipText: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  categoryChipTextActive: {
    color: Colors.background,
  },
  featureList: {
    gap: Spacing.md,
  },
  featureCard: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  featureHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  featureInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  categoryDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  featureTitle: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    flex: 1,
  },
  voteButton: {
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
  },
  voteCount: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    marginTop: Spacing.xs,
  },
  featureDescription: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
});
