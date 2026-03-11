import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Animated,
  Dimensions,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { safeBack } from '@/lib/routes';
import { useImageGeneration } from '@fastshot/ai';
import * as Haptics from 'expo-haptics';
import { AIThinkingIndicator } from '@/components/ai/AIThinkingIndicator';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface StylePreset {
  id: string;
  name: string;
  icon: keyof typeof Ionicons.glyphMap;
  prompt: string;
  color: string;
}

const AVATAR_PRESETS: StylePreset[] = [
  {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    icon: 'flash',
    prompt: 'Cyberpunk futuristic avatar portrait with neon cyan and dark blue lighting, high-tech vibes, professional',
    color: Colors.primary,
  },
  {
    id: 'minimal',
    name: 'Minimal',
    icon: 'remove-circle-outline',
    prompt: 'Minimalist professional avatar with clean lines, subtle gradients in slate and cyan, modern design',
    color: Colors.textSecondary,
  },
  {
    id: 'abstract',
    name: 'Abstract',
    icon: 'shapes',
    prompt: 'Abstract geometric avatar with flowing shapes, electric cyan accents on dark background, artistic',
    color: Colors.warning,
  },
  {
    id: 'corporate',
    name: 'Corporate',
    icon: 'briefcase',
    prompt: 'Professional corporate avatar, sleek design with subtle cyan highlights, executive style',
    color: Colors.success,
  },
];

const BACKGROUND_PRESETS: StylePreset[] = [
  {
    id: 'command-center',
    name: 'Command Center',
    icon: 'grid',
    prompt: 'Futuristic command center dashboard background with holographic displays, dark blue-black with cyan accents',
    color: Colors.primary,
  },
  {
    id: 'digital-waves',
    name: 'Digital Waves',
    icon: 'pulse',
    prompt: 'Abstract digital wave patterns in deep blue and cyan, flowing data visualization aesthetic',
    color: '#6366F1',
  },
  {
    id: 'neural-network',
    name: 'Neural Network',
    icon: 'git-network',
    prompt: 'Neural network visualization background with connected nodes, dark theme with glowing cyan connections',
    color: '#10B981',
  },
  {
    id: 'gradient-mesh',
    name: 'Gradient Mesh',
    icon: 'color-palette',
    prompt: 'Smooth gradient mesh background in dark blue, slate, and electric cyan, professional and modern',
    color: '#F59E0B',
  },
];

export default function AIAssetsScreen() {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<'avatar' | 'background'>('avatar');
  const [customPrompt, setCustomPrompt] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [generatedImages, setGeneratedImages] = useState<string[]>([]);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const scanLineAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0.3)).current;

  const { generateImage, isLoading, data, error } = useImageGeneration();

  // Update generated images when data changes
  useEffect(() => {
    if (data?.images && data.images.length > 0) {
      const newImages = data.images;
      setGeneratedImages((prev) => [...newImages, ...prev]);
      setSelectedImage(newImages[0]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [data]);

  // Animations
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 0.8,
          duration: 1500,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0.3,
          duration: 1500,
          useNativeDriver: true,
        }),
      ])
    ).start();

    if (isLoading) {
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
    } else {
      scanLineAnim.stopAnimation();
      scanLineAnim.setValue(0);
    }
  }, [glowAnim, isLoading, scanLineAnim]);

  const handlePresetSelect = (preset: StylePreset) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedPreset(preset.id);
    setCustomPrompt(preset.prompt);
  };

  const handleGenerate = async () => {
    if (!customPrompt.trim()) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    const finalPrompt = activeTab === 'avatar'
      ? `Create a professional avatar: ${customPrompt}. High quality, centered composition, suitable for profile picture.`
      : `Create a wide background image: ${customPrompt}. High quality, 16:9 aspect ratio, suitable for dashboard background.`;

    try {
      await generateImage({
        prompt: finalPrompt,
        width: activeTab === 'avatar' ? 512 : 1024,
        height: activeTab === 'avatar' ? 512 : 576,
      });
    } catch (err) {
      console.error('Generation error:', err);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const handleSelectImage = (imageUrl: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedImage(imageUrl);
  };

  const handleApply = () => {
    if (!selectedImage) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    // In a real app, save the selected image to user profile
    safeBack();
  };

  const presets = activeTab === 'avatar' ? AVATAR_PRESETS : BACKGROUND_PRESETS;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Scan line effect when generating */}
      {isLoading && (
        <Animated.View
          style={[
            styles.scanLine,
            {
              transform: [
                {
                  translateY: scanLineAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-50, 800],
                  }),
                },
              ],
              opacity: scanLineAnim.interpolate({
                inputRange: [0, 0.1, 0.9, 1],
                outputRange: [0, 0.5, 0.5, 0],
              }),
            },
          ]}
        />
      )}

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => safeBack()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <View>
          <Text style={styles.title}>AI Asset Generator</Text>
          <View style={styles.poweredBy}>
            <Ionicons name="sparkles" size={12} color={Colors.primary} />
            <Text style={styles.poweredByText}>Powered by Newell AI</Text>
          </View>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Tab Selector */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'avatar' && styles.tabActive]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setActiveTab('avatar');
              setSelectedPreset(null);
              setCustomPrompt('');
            }}
          >
            <Ionicons
              name="person-circle"
              size={20}
              color={activeTab === 'avatar' ? Colors.background : Colors.textSecondary}
            />
            <Text
              style={[
                styles.tabText,
                activeTab === 'avatar' && styles.tabTextActive,
              ]}
            >
              Avatar
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === 'background' && styles.tabActive]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setActiveTab('background');
              setSelectedPreset(null);
              setCustomPrompt('');
            }}
          >
            <Ionicons
              name="image"
              size={20}
              color={activeTab === 'background' ? Colors.background : Colors.textSecondary}
            />
            <Text
              style={[
                styles.tabText,
                activeTab === 'background' && styles.tabTextActive,
              ]}
            >
              Background
            </Text>
          </TouchableOpacity>
        </View>

        {/* Preview Area */}
        <View style={styles.previewSection}>
          <BlurView intensity={20} tint="dark" style={styles.previewCard}>
            {isLoading ? (
              <View style={styles.loadingContainer}>
                <AIThinkingIndicator
                  visible={true}
                  variant="glow"
                  size="large"
                  label="Generating your asset..."
                />
                <Text style={styles.loadingSubtext}>This may take 10-30 seconds</Text>
              </View>
            ) : selectedImage ? (
              <View style={styles.previewImageContainer}>
                <Image
                  source={{ uri: selectedImage }}
                  style={[
                    styles.previewImage,
                    activeTab === 'avatar' && styles.previewImageAvatar,
                  ]}
                  resizeMode={activeTab === 'avatar' ? 'cover' : 'cover'}
                />
                <Animated.View
                  style={[
                    styles.previewGlow,
                    { opacity: glowAnim },
                  ]}
                />
              </View>
            ) : (
              <View style={styles.emptyPreview}>
                <Ionicons
                  name={activeTab === 'avatar' ? 'person-circle-outline' : 'image-outline'}
                  size={64}
                  color={Colors.textMuted}
                />
                <Text style={styles.emptyText}>
                  Select a style or enter a custom prompt
                </Text>
              </View>
            )}
          </BlurView>
        </View>

        {/* Generated Gallery */}
        {generatedImages.length > 0 && (
          <View style={styles.gallerySection}>
            <Text style={styles.sectionTitle}>GENERATED ASSETS</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.galleryScroll}
            >
              {generatedImages.map((imageUrl, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.galleryItem,
                    selectedImage === imageUrl && styles.galleryItemSelected,
                  ]}
                  onPress={() => handleSelectImage(imageUrl)}
                >
                  <Image
                    source={{ uri: imageUrl }}
                    style={styles.galleryImage}
                    resizeMode="cover"
                  />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Style Presets */}
        <View style={styles.presetsSection}>
          <Text style={styles.sectionTitle}>STYLE PRESETS</Text>
          <View style={styles.presetsGrid}>
            {presets.map((preset) => (
              <TouchableOpacity
                key={preset.id}
                style={[
                  styles.presetCard,
                  selectedPreset === preset.id && styles.presetCardSelected,
                ]}
                onPress={() => handlePresetSelect(preset)}
              >
                <View
                  style={[
                    styles.presetIcon,
                    { backgroundColor: preset.color + '20' },
                  ]}
                >
                  <Ionicons name={preset.icon} size={24} color={preset.color} />
                </View>
                <Text style={styles.presetName}>{preset.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Custom Prompt */}
        <View style={styles.promptSection}>
          <Text style={styles.sectionTitle}>CUSTOM PROMPT</Text>
          <BlurView intensity={20} tint="dark" style={styles.promptCard}>
            <TextInput
              style={styles.promptInput}
              placeholder={`Describe your ${activeTab}...`}
              placeholderTextColor={Colors.textMuted}
              value={customPrompt}
              onChangeText={setCustomPrompt}
              multiline
              numberOfLines={4}
            />
            <View style={styles.promptFooter}>
              <View style={styles.promptHint}>
                <Ionicons name="bulb-outline" size={14} color={Colors.warning} />
                <Text style={styles.promptHintText}>
                  Try: &quot;Cyberpunk corporate avatar in cyan and slate&quot;
                </Text>
              </View>
              <Text style={styles.charCount}>{customPrompt.length}/500</Text>
            </View>
          </BlurView>
        </View>

        {/* Error Display */}
        {error && (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle" size={20} color={Colors.error} />
            <Text style={styles.errorText}>{error.message}</Text>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actionSection}>
          <TouchableOpacity
            style={[
              styles.generateButton,
              (!customPrompt.trim() || isLoading) && styles.generateButtonDisabled,
            ]}
            onPress={handleGenerate}
            disabled={!customPrompt.trim() || isLoading}
          >
            <Ionicons
              name="sparkles"
              size={20}
              color={isLoading ? Colors.textMuted : Colors.background}
            />
            <Text
              style={[
                styles.generateButtonText,
                isLoading && styles.generateButtonTextDisabled,
              ]}
            >
              {isLoading ? 'Generating...' : 'Generate Asset'}
            </Text>
          </TouchableOpacity>

          {selectedImage && (
            <TouchableOpacity
              style={styles.applyButton}
              onPress={handleApply}
            >
              <Ionicons name="checkmark-circle" size={20} color={Colors.primary} />
              <Text style={styles.applyButtonText}>Apply to Profile</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={{ height: insets.bottom + Spacing.xxl }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 15,
    zIndex: 100,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...Typography.h2,
    color: Colors.text,
    textAlign: 'center',
  },
  poweredBy: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginTop: 2,
  },
  poweredByText: {
    ...Typography.caption,
    color: Colors.primary,
  },
  tabContainer: {
    flexDirection: 'row',
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: 4,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
  },
  tabActive: {
    backgroundColor: Colors.primary,
  },
  tabText: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  tabTextActive: {
    color: Colors.background,
  },
  previewSection: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  previewCard: {
    height: 250,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContainer: {
    alignItems: 'center',
    gap: Spacing.md,
  },
  loadingSubtext: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  previewImageContainer: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  previewImageAvatar: {
    borderRadius: 0,
  },
  previewGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 2,
    borderColor: Colors.primary,
    borderRadius: BorderRadius.lg,
  },
  emptyPreview: {
    alignItems: 'center',
    gap: Spacing.md,
  },
  emptyText: {
    ...Typography.bodySmall,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  gallerySection: {
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  galleryScroll: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  galleryItem: {
    width: 80,
    height: 80,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  galleryItemSelected: {
    borderColor: Colors.primary,
  },
  galleryImage: {
    width: '100%',
    height: '100%',
  },
  presetsSection: {
    marginBottom: Spacing.lg,
  },
  presetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  presetCard: {
    width: (SCREEN_WIDTH - Spacing.lg * 2 - Spacing.sm * 3) / 4,
    aspectRatio: 1,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  presetCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + '10',
  },
  presetIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  presetName: {
    ...Typography.caption,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  promptSection: {
    marginBottom: Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  promptCard: {
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  promptInput: {
    ...Typography.body,
    color: Colors.text,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  promptFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  promptHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flex: 1,
  },
  promptHintText: {
    ...Typography.caption,
    color: Colors.textMuted,
    flex: 1,
  },
  charCount: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    padding: Spacing.md,
    backgroundColor: Colors.error + '20',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.error + '40',
  },
  errorText: {
    ...Typography.bodySmall,
    color: Colors.error,
    flex: 1,
  },
  actionSection: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },
  generateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  generateButtonDisabled: {
    backgroundColor: Colors.surfaceLight,
  },
  generateButtonText: {
    ...Typography.body,
    color: Colors.background,
    fontWeight: '600',
  },
  generateButtonTextDisabled: {
    color: Colors.textMuted,
  },
  applyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  applyButtonText: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: '600',
  },
});
