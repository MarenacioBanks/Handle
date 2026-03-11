/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Animated,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { useImageAnalysis, useTextGeneration } from '@fastshot/ai';
import * as Haptics from 'expo-haptics';
import { AIThinkingIndicator } from './AIThinkingIndicator';

interface SuggestedAction {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  description: string;
  type: 'calendar' | 'contact' | 'link' | 'copy' | 'share' | 'search';
}

interface ImageScannerProps {
  imageUri: string;
  isFromUser: boolean;
  timestamp: Date;
  onActionSelect?: (action: SuggestedAction) => void;
}

export function ImageScanner({
  imageUri,
  isFromUser,
  timestamp,
  onActionSelect,
}: ImageScannerProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [scanComplete, setScanComplete] = useState(false);
  const [description, setDescription] = useState<string | null>(null);
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [suggestedActions, setSuggestedActions] = useState<SuggestedAction[]>([]);
  const [showResults, setShowResults] = useState(false);

  const scanLineAnim = useRef(new Animated.Value(0)).current;
  const resultsFadeAnim = useRef(new Animated.Value(0)).current;

  const { analyzeImage, isLoading: isAnalyzing } = useImageAnalysis();
  const { generateText, isLoading: isGeneratingActions } = useTextGeneration();

  useEffect(() => {
    if (isScanning) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(scanLineAnim, {
            toValue: 1,
            duration: 1500,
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
  }, [isScanning]);

  useEffect(() => {
    if (scanComplete) {
      Animated.timing(resultsFadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start();
    }
  }, [scanComplete]);

  const handleScanImage = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsScanning(true);
    setShowResults(true);

    try {
      // Step 1: Analyze image for description and OCR
      const analysisResult = await analyzeImage({
        imageUrl: imageUri,
        prompt: `Analyze this image and provide:
1. A brief description of what's in the image (1-2 sentences)
2. Any text visible in the image (OCR)
3. Key elements that could be actionable (dates, phone numbers, emails, links, events, contacts)

Format your response as:
DESCRIPTION: [description]
TEXT: [any extracted text, or "None" if no text]
ACTIONABLE: [list any actionable items like dates, contacts, etc., or "None"]`,
      });

      if (analysisResult) {
        // Parse the analysis result
        const descMatch = analysisResult.match(/DESCRIPTION:\s*(.+?)(?=TEXT:|$)/s);
        const textMatch = analysisResult.match(/TEXT:\s*(.+?)(?=ACTIONABLE:|$)/s);
        const actionMatch = analysisResult.match(/ACTIONABLE:\s*(.+?)$/s);

        const desc = descMatch?.[1]?.trim() || 'Unable to analyze image';
        const text = textMatch?.[1]?.trim();
        const actionable = actionMatch?.[1]?.trim();

        setDescription(desc);
        if (text && text.toLowerCase() !== 'none') {
          setExtractedText(text);
        }

        // Step 2: Generate suggested actions based on content
        if (actionable && actionable.toLowerCase() !== 'none') {
          const actionsResult = await generateText(
            `Based on this image content: "${desc}" and these actionable items: "${actionable}", suggest 1-3 relevant actions the user might want to take.

For each action, provide in this exact format (one per line):
TYPE|LABEL|DESCRIPTION

Where TYPE must be one of: calendar, contact, link, copy, share, search
LABEL is a short action name (2-4 words)
DESCRIPTION is a brief explanation (under 10 words)

Example: calendar|Save to Calendar|Add the event date to your calendar`
          );

          if (actionsResult) {
            const actions: SuggestedAction[] = actionsResult
              .split('\n')
              .filter((line) => line.includes('|'))
              .slice(0, 3)
              .map((line, index) => {
                const [type, label, description] = line.split('|').map((s) => s.trim());
                const iconMap: Record<string, keyof typeof Ionicons.glyphMap> = {
                  calendar: 'calendar-outline',
                  contact: 'person-add-outline',
                  link: 'link-outline',
                  copy: 'copy-outline',
                  share: 'share-outline',
                  search: 'search-outline',
                };
                return {
                  id: `action-${index}`,
                  icon: iconMap[type] || 'ellipsis-horizontal',
                  label: label || 'Action',
                  description: description || '',
                  type: (type as SuggestedAction['type']) || 'copy',
                };
              });

            setSuggestedActions(actions);
          }
        }
      }
    } catch (error) {
      console.error('Image scanning error:', error);
      setDescription('Failed to analyze image');
    } finally {
      setIsScanning(false);
      setScanComplete(true);
    }
  };

  const handleActionPress = (action: SuggestedAction) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onActionSelect?.(action);
  };

  const scanLineTranslate = scanLineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 200],
  });

  return (
    <View
      style={[
        styles.container,
        isFromUser ? styles.userMessage : styles.otherMessage,
      ]}
    >
      <View
        style={[
          styles.bubble,
          isFromUser ? styles.userBubble : styles.otherBubble,
        ]}
      >
        {/* Image with scan effect */}
        <View style={styles.imageContainer}>
          <Image source={{ uri: imageUri }} style={styles.image} />

          {/* Scan line effect */}
          {isScanning && (
            <Animated.View
              style={[
                styles.scanLine,
                { transform: [{ translateY: scanLineTranslate }] },
              ]}
            />
          )}

          {/* Scan button overlay */}
          {!showResults && (
            <TouchableOpacity
              style={styles.scanOverlay}
              onPress={handleScanImage}
            >
              <BlurView intensity={60} tint="dark" style={styles.scanButton}>
                <Ionicons name="scan-outline" size={20} color={Colors.primary} />
                <Text style={styles.scanButtonText}>Scan Image</Text>
              </BlurView>
            </TouchableOpacity>
          )}
        </View>

        {/* Scan Results */}
        {showResults && (
          <Animated.View style={[styles.resultsContainer, { opacity: resultsFadeAnim }]}>
            <BlurView intensity={30} tint="dark" style={styles.resultsContent}>
              <View style={styles.resultsHeader}>
                <Ionicons name="sparkles" size={14} color={Colors.primary} />
                <Text style={styles.resultsTitle}>Newell AI Vision</Text>
                {(isAnalyzing || isGeneratingActions) && (
                  <View style={styles.scanningBadge}>
                    <Text style={styles.scanningText}>Scanning...</Text>
                  </View>
                )}
              </View>

              {(isAnalyzing || isGeneratingActions) ? (
                <AIThinkingIndicator
                  visible={true}
                  variant="scan"
                  size="medium"
                  label="Analyzing image content..."
                />
              ) : (
                <ScrollView style={styles.resultsScroll} showsVerticalScrollIndicator={false}>
                  {/* Description */}
                  {description && (
                    <View style={styles.resultSection}>
                      <View style={styles.resultSectionHeader}>
                        <Ionicons name="eye-outline" size={14} color={Colors.textSecondary} />
                        <Text style={styles.resultSectionTitle}>Description</Text>
                      </View>
                      <Text style={styles.descriptionText}>{description}</Text>
                    </View>
                  )}

                  {/* Extracted Text (OCR) */}
                  {extractedText && (
                    <View style={styles.resultSection}>
                      <View style={styles.resultSectionHeader}>
                        <Ionicons name="text-outline" size={14} color={Colors.textSecondary} />
                        <Text style={styles.resultSectionTitle}>Extracted Text</Text>
                      </View>
                      <View style={styles.extractedTextContainer}>
                        <Text style={styles.extractedText}>{extractedText}</Text>
                        <TouchableOpacity
                          style={styles.copyButton}
                          onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            // Copy to clipboard functionality
                          }}
                        >
                          <Ionicons name="copy-outline" size={14} color={Colors.primary} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}

                  {/* Suggested Actions */}
                  {suggestedActions.length > 0 && (
                    <View style={styles.resultSection}>
                      <View style={styles.resultSectionHeader}>
                        <Ionicons name="flash-outline" size={14} color={Colors.textSecondary} />
                        <Text style={styles.resultSectionTitle}>Suggested Actions</Text>
                      </View>
                      <View style={styles.actionsContainer}>
                        {suggestedActions.map((action) => (
                          <TouchableOpacity
                            key={action.id}
                            style={styles.actionButton}
                            onPress={() => handleActionPress(action)}
                          >
                            <View style={styles.actionIconContainer}>
                              <Ionicons name={action.icon} size={16} color={Colors.primary} />
                            </View>
                            <View style={styles.actionTextContainer}>
                              <Text style={styles.actionLabel}>{action.label}</Text>
                              <Text style={styles.actionDescription}>{action.description}</Text>
                            </View>
                            <Ionicons
                              name="chevron-forward"
                              size={16}
                              color={Colors.textMuted}
                            />
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  )}
                </ScrollView>
              )}
            </BlurView>
          </Animated.View>
        )}

        {/* Timestamp */}
        <Text
          style={[
            styles.timestamp,
            { color: isFromUser ? 'rgba(15, 23, 42, 0.5)' : Colors.textMuted },
          ]}
        >
          {timestamp.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
          })}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.md,
  },
  userMessage: {
    alignItems: 'flex-end',
  },
  otherMessage: {
    alignItems: 'flex-start',
  },
  bubble: {
    maxWidth: '85%',
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
  },
  userBubble: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 4,
  },
  otherBubble: {
    backgroundColor: Colors.surface,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  imageContainer: {
    position: 'relative',
    borderRadius: BorderRadius.sm,
    overflow: 'hidden',
  },
  image: {
    width: 250,
    height: 200,
    borderRadius: BorderRadius.sm,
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
    shadowRadius: 10,
  },
  scanOverlay: {
    position: 'absolute',
    bottom: Spacing.sm,
    left: Spacing.sm,
    right: Spacing.sm,
  },
  scanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    overflow: 'hidden',
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
  },
  scanButtonText: {
    ...Typography.bodySmall,
    color: Colors.primary,
    fontWeight: '600',
  },
  resultsContainer: {
    padding: Spacing.sm,
  },
  resultsContent: {
    borderRadius: BorderRadius.sm,
    padding: Spacing.md,
    overflow: 'hidden',
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.primary + '30',
  },
  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  resultsTitle: {
    ...Typography.bodySmall,
    color: Colors.primary,
    fontWeight: '600',
    flex: 1,
  },
  scanningBadge: {
    backgroundColor: Colors.primary + '20',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  scanningText: {
    ...Typography.caption,
    color: Colors.primary,
    fontSize: 10,
  },
  resultsScroll: {
    maxHeight: 200,
  },
  resultSection: {
    marginBottom: Spacing.md,
  },
  resultSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  resultSectionTitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  descriptionText: {
    ...Typography.bodySmall,
    color: Colors.text,
    lineHeight: 20,
  },
  extractedTextContainer: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceLight,
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
    gap: Spacing.sm,
  },
  extractedText: {
    ...Typography.bodySmall,
    color: Colors.text,
    flex: 1,
    fontFamily: 'monospace',
  },
  copyButton: {
    padding: Spacing.xs,
  },
  actionsContainer: {
    gap: Spacing.sm,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceLight,
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
    gap: Spacing.sm,
  },
  actionIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionTextContainer: {
    flex: 1,
  },
  actionLabel: {
    ...Typography.bodySmall,
    color: Colors.text,
    fontWeight: '600',
  },
  actionDescription: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  timestamp: {
    ...Typography.caption,
    padding: Spacing.sm,
    textAlign: 'right',
  },
});
