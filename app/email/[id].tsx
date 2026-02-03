import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

export default function EmailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams();

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>

        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.headerButton}>
            <Ionicons name="trash-outline" size={20} color={Colors.text} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerButton}>
            <Ionicons name="archive-outline" size={20} color={Colors.text} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerButton}>
            <Ionicons name="ellipsis-horizontal" size={20} color={Colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Email Header */}
        <View style={styles.emailHeader}>
          <Text style={styles.subject}>Re: Q3 Strategy Call Notes</Text>

          <View style={styles.senderInfo}>
            <View style={styles.senderAvatar}>
              <Ionicons name="person" size={20} color={Colors.primary} />
            </View>
            <View style={styles.senderDetails}>
              <Text style={styles.senderName}>Sarah Johnson</Text>
              <Text style={styles.senderEmail}>sarah.j@company.com</Text>
            </View>
            <Text style={styles.emailTime}>9:00 AM</Text>
          </View>
        </View>

        {/* Email Body - Chat-like Format */}
        <View style={styles.emailBody}>
          <View style={styles.messageBlock}>
            <Text style={styles.messageText}>Hi team,</Text>
          </View>

          <View style={styles.messageBlock}>
            <Text style={styles.messageText}>
              Thank you for joining today's strategy call. Here are the key takeaways and
              action items we discussed:
            </Text>
          </View>

          <View style={styles.messageBlock}>
            <Text style={styles.sectionTitle}>Key Points:</Text>
            <Text style={styles.messageText}>
              • Q3 revenue targets are on track{'\n'}
              • New product launch scheduled for next month{'\n'}
              • Team expansion approved for engineering
            </Text>
          </View>

          <View style={styles.messageBlock}>
            <Text style={styles.sectionTitle}>Action Items:</Text>
            <Text style={styles.messageText}>
              1. Review the updated roadmap by Friday{'\n'}
              2. Schedule follow-up meetings with stakeholders{'\n'}
              3. Prepare presentation for board meeting
            </Text>
          </View>

          <View style={styles.messageBlock}>
            <Text style={styles.messageText}>
              Please let me know if you have any questions or need clarification on any
              points.
            </Text>
          </View>

          <View style={styles.messageBlock}>
            <Text style={styles.messageText}>Best regards,{'\n'}Sarah</Text>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity style={styles.actionButton}>
            <Ionicons name="arrow-undo" size={20} color={Colors.primary} />
            <Text style={styles.actionText}>Reply</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionButton}>
            <Ionicons name="arrow-redo" size={20} color={Colors.primary} />
            <Text style={styles.actionText}>Forward</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionButton}>
            <Ionicons name="calendar" size={20} color={Colors.primary} />
            <Text style={styles.actionText}>Schedule</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: Spacing.xxl }} />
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
    marginRight: Spacing.md,
  },
  headerActions: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  headerButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  emailHeader: {
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  subject: {
    ...Typography.h2,
    color: Colors.text,
    marginBottom: Spacing.lg,
  },
  senderInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  senderAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  senderDetails: {
    flex: 1,
  },
  senderName: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 2,
  },
  senderEmail: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  emailTime: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  emailBody: {
    padding: Spacing.lg,
  },
  messageBlock: {
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sectionTitle: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: '600',
    marginBottom: Spacing.sm,
  },
  messageText: {
    ...Typography.body,
    color: Colors.text,
    lineHeight: 24,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  actionButton: {
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  actionText: {
    ...Typography.caption,
    color: Colors.primary,
    marginTop: Spacing.xs,
    fontWeight: '600',
  },
});
