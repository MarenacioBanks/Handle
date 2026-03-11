import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useTextGeneration } from '@fastshot/ai';
import { useEffect, useState } from 'react';

interface EmailSummaryCardProps {
  emailId: string;
  subject: string;
  sender: string;
  content: string;
  time: string;
  onPress: () => void;
}

export function EmailSummaryCard({
  emailId,
  subject,
  sender,
  content,
  time,
  onPress,
}: EmailSummaryCardProps) {
  const [summary, setSummary] = useState<string | null>(null);
  const { generateText, isLoading } = useTextGeneration();

  useEffect(() => {
    // Generate TL;DR summary
    const generateSummary = async () => {
      try {
        const result = await generateText(
          `Generate a concise TL;DR summary (max 15 words) of this email:\n\nSubject: ${subject}\n\nContent: ${content}`
        );
        if (result) {
          setSummary(result);
        }
      } catch (error) {
        console.error('Error generating summary:', error);
        // Fallback to truncated content
        setSummary(content.slice(0, 80) + '...');
      }
    };

    generateSummary();
  }, [content, generateText, subject]);

  return (
    <TouchableOpacity onPress={onPress} style={styles.container}>
      <BlurView intensity={15} tint="dark" style={styles.card}>
        <View style={styles.header}>
          <View style={styles.iconContainer}>
            <Ionicons name="mail" size={20} color={Colors.primary} />
          </View>
          <View style={styles.headerInfo}>
            <Text style={styles.sender}>{sender}</Text>
            <Text style={styles.time}>{time}</Text>
          </View>
        </View>

        <Text style={styles.subject} numberOfLines={1}>
          {subject}
        </Text>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={Colors.primary} />
            <Text style={styles.loadingText}>Generating TL;DR...</Text>
          </View>
        ) : (
          <View style={styles.summaryContainer}>
            <View style={styles.summaryBadge}>
              <Ionicons name="sparkles" size={12} color={Colors.primary} />
              <Text style={styles.summaryBadgeText}>AI TL;DR</Text>
            </View>
            <Text style={styles.summary} numberOfLines={2}>
              {summary || content}
            </Text>
          </View>
        )}
      </BlurView>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.md,
  },
  card: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.sm,
  },
  headerInfo: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sender: {
    ...Typography.bodySmall,
    color: Colors.text,
    fontWeight: '600',
  },
  time: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  subject: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: Spacing.sm,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  loadingText: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontStyle: 'italic',
  },
  summaryContainer: {
    marginTop: Spacing.xs,
  },
  summaryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(6, 182, 212, 0.1)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.xs,
    gap: 4,
  },
  summaryBadgeText: {
    ...Typography.caption,
    color: Colors.primary,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  summary: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
});
