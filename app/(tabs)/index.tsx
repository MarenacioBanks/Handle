import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

export default function CommandCenter() {
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState('');
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Pulse animation for active avatar
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Command Center</Text>
        <TouchableOpacity>
          <Ionicons name="notifications-outline" size={24} color={Colors.text} />
        </TouchableOpacity>
      </View>

      {/* Global Search */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={Colors.textMuted} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search @Handles, Messages, Feeds..."
          placeholderTextColor={Colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Latest Ping - Glassmorphism Card */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>LATEST PING</Text>
            <TouchableOpacity>
              <Ionicons name="ellipsis-horizontal" size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={styles.pingContent}
            onPress={() => router.push('/ping/1')}
          >
            <View style={styles.avatarContainer}>
              <Animated.View style={[styles.avatarPulse, { transform: [{ scale: pulseAnim }] }]} />
              <View style={styles.avatar}>
                <Ionicons name="person" size={24} color={Colors.primary} />
              </View>
            </View>
            <View style={styles.pingInfo}>
              <Text style={styles.handleText}>@SarahJ</Text>
              <Text style={styles.pingMessage}>Project sync in 5m? ⚡</Text>
            </View>
            <TouchableOpacity style={styles.quickReply}>
              <Text style={styles.quickReplyText}>Quick Reply</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </BlurView>

        {/* Recent Activity */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>RECENT ACTIVITY</Text>
          </View>

          <TouchableOpacity
            style={styles.activityItem}
            onPress={() => router.push('/chat/1')}
          >
            <View style={styles.activityIcon}>
              <Ionicons name="chatbubble" size={20} color={Colors.primary} />
            </View>
            <View style={styles.activityContent}>
              <Text style={styles.activityHandle}>@AlexM</Text>
              <Text style={styles.activityText}>Did you see the new design mockups?</Text>
            </View>
            <Text style={styles.activityTime}>Yesterday</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.activityItem}
            onPress={() => router.push('/email/1')}
          >
            <View style={styles.activityIcon}>
              <Ionicons name="mail" size={20} color={Colors.primary} />
            </View>
            <View style={styles.activityContent}>
              <Text style={styles.activityHandle}>Client Meeting</Text>
              <Text style={styles.activityText}>Re: Q3 Strategy Call Notes</Text>
            </View>
            <Text style={styles.activityTime}>9:00 AM</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.activityItem}
            onPress={() => router.push('/post/1')}
          >
            <View style={styles.activityIcon}>
              <Ionicons name="megaphone" size={20} color={Colors.primary} />
            </View>
            <View style={styles.activityContent}>
              <Text style={styles.activityHandle}>@TechNews</Text>
              <Text style={styles.activityText}>The software to brol hype reboot the...</Text>
            </View>
            <Text style={styles.activityTime}>Now</Text>
          </TouchableOpacity>
        </BlurView>

        {/* Handle Stream Preview */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>HANDLE STREAM</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/feed')}>
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.feedPreview}>
            <View style={styles.feedItem}>
              <View style={styles.feedAvatar}>
                <Ionicons name="person" size={20} color={Colors.primary} />
              </View>
              <View style={styles.feedContent}>
                <Text style={styles.feedHandle}>@CreativeDaily</Text>
                <Text style={styles.feedText}>
                  Exploring new frontiers in AI art. #HandleCreate
                </Text>
              </View>
            </View>
          </View>
        </BlurView>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.quickActionButton}
            onPress={() => router.push('/(tabs)/chats')}
          >
            <Ionicons name="chatbubbles-outline" size={24} color={Colors.primary} />
            <Text style={styles.quickActionText}>New Chat</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionButton}
            onPress={() => router.push('/voice-call/new')}
          >
            <Ionicons name="call-outline" size={24} color={Colors.primary} />
            <Text style={styles.quickActionText}>Voice Call</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionButton}
            onPress={() => router.push('/video-call/new')}
          >
            <Ionicons name="videocam-outline" size={24} color={Colors.primary} />
            <Text style={styles.quickActionText}>Video Call</Text>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  title: {
    ...Typography.h1,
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
  content: {
    flex: 1,
  },
  glassCard: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    padding: Spacing.lg,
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
  },
  pingContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: Spacing.md,
  },
  avatarPulse: {
    position: 'absolute',
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: Colors.primary,
    opacity: 0.2,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  pingInfo: {
    flex: 1,
  },
  handleText: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 2,
  },
  pingMessage: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
  },
  quickReply: {
    backgroundColor: Colors.surfaceLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
  },
  quickReplyText: {
    ...Typography.bodySmall,
    color: Colors.primary,
    fontWeight: '600',
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  activityContent: {
    flex: 1,
  },
  activityHandle: {
    ...Typography.bodySmall,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 2,
  },
  activityText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  activityTime: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  viewAllText: {
    ...Typography.bodySmall,
    color: Colors.primary,
    fontWeight: '600',
  },
  feedPreview: {
    marginTop: Spacing.sm,
  },
  feedItem: {
    flexDirection: 'row',
  },
  feedAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  feedContent: {
    flex: 1,
  },
  feedHandle: {
    ...Typography.bodySmall,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 4,
  },
  feedText: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.md,
  },
  quickActionButton: {
    alignItems: 'center',
    padding: Spacing.md,
  },
  quickActionText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
});
