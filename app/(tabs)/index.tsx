import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Animated,
  Dimensions,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { useTextGeneration } from '@fastshot/ai';
import { AIThinkingIndicator } from '@/components/ai/AIThinkingIndicator';
import { PersonaToggle, Persona } from '@/components/PersonaToggle';
import { NetworkPulseIndicator } from '@/components/network/NetworkPulseIndicator';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Priority levels for AI categorization
type Priority = 'high' | 'general' | 'social';

interface CommunicationActivity {
  id: string;
  type: 'call' | 'email' | 'chat' | 'social';
  handle: string;
  status: 'active' | 'unread' | 'missed' | 'read';
  preview: string;
  timestamp: Date;
  callType?: 'voice' | 'video';
  priority?: Priority;
}

const MOCK_ACTIVITIES: CommunicationActivity[] = [
  {
    id: '1',
    type: 'chat',
    handle: '@AlexM',
    status: 'unread',
    preview: 'What do you think of the new color palette?',
    timestamp: new Date(),
    priority: 'high',
  },
  {
    id: '2',
    type: 'email',
    handle: 'Client Meeting',
    status: 'unread',
    preview: 'Re: Q3 Strategy Call Notes - Action items needed',
    timestamp: new Date(),
    priority: 'high',
  },
  {
    id: '3',
    type: 'call',
    handle: '@SarahJ',
    status: 'missed',
    preview: 'Missed video call',
    timestamp: new Date(),
    callType: 'video',
    priority: 'high',
  },
  {
    id: '4',
    type: 'email',
    handle: 'Newsletter',
    status: 'unread',
    preview: 'Weekly Tech Digest - Your weekly roundup',
    timestamp: new Date(),
    priority: 'general',
  },
  {
    id: '5',
    type: 'social',
    handle: '@TechNews',
    status: 'unread',
    preview: 'The software to believe is making waves...',
    timestamp: new Date(),
    priority: 'social',
  },
  {
    id: '6',
    type: 'chat',
    handle: '@DesignTeam',
    status: 'read',
    preview: 'Great work on the mockups everyone!',
    timestamp: new Date(Date.now() - 3600000),
    priority: 'general',
  },
];

export default function CommandCenter() {
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState('');
  const [activities, setActivities] = useState(MOCK_ACTIVITIES);
  const [unreadCount, setUnreadCount] = useState(3);
  const [activePersona, setActivePersona] = useState<Persona>('personal');
  const [selectedPriority, setSelectedPriority] = useState<Priority | 'all'>('all');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeCallStatus, setActiveCallStatus] = useState<'none' | 'voice' | 'video'>('none');

  // Animation refs
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0.3)).current;
  const notificationPulse = useRef(new Animated.Value(1)).current;
  const scanLineAnim = useRef(new Animated.Value(0)).current;
  const activeCallGlow = useRef(new Animated.Value(0.5)).current;

  const { generateText } = useTextGeneration();

  // Calculate counts by priority
  const priorityCounts = {
    high: activities.filter((a) => a.priority === 'high' && (a.status === 'unread' || a.status === 'missed')).length,
    general: activities.filter((a) => a.priority === 'general' && a.status === 'unread').length,
    social: activities.filter((a) => a.priority === 'social' && a.status === 'unread').length,
  };

  // Calculate unread counts
  useEffect(() => {
    const unread = activities.filter(
      (a) => a.status === 'unread' || a.status === 'missed'
    ).length;
    setUnreadCount(unread);
  }, [activities]);

  // Animations
  useEffect(() => {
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

    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 0.8,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0.3,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(notificationPulse, {
          toValue: 1.2,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(notificationPulse, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 3000,
          useNativeDriver: true,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Active call glow animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(activeCallGlow, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(activeCallGlow, {
          toValue: 0.5,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const handleQuickReply = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/ping/1');
  };

  const handleNotifications = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleAIAnalyze = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsAnalyzing(true);

    // Simulate AI analysis with a delay
    setTimeout(() => {
      setIsAnalyzing(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, 2000);
  };

  const handlePriorityFilter = (priority: Priority | 'all') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedPriority(priority);
  };

  const getActivityIcon = (activity: CommunicationActivity): keyof typeof Ionicons.glyphMap => {
    switch (activity.type) {
      case 'call':
        return activity.callType === 'video' ? 'videocam' : 'call';
      case 'email':
        return 'mail';
      case 'chat':
        return 'chatbubble';
      case 'social':
        return 'globe';
      default:
        return 'notifications';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return Colors.success;
      case 'unread':
        return Colors.primary;
      case 'missed':
        return Colors.error;
      default:
        return Colors.textMuted;
    }
  };

  const getPriorityColor = (priority: Priority) => {
    switch (priority) {
      case 'high':
        return Colors.error;
      case 'general':
        return Colors.primary;
      case 'social':
        return Colors.success;
    }
  };

  const navigateToActivity = (activity: CommunicationActivity) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    switch (activity.type) {
      case 'chat':
        router.push('/chat/1');
        break;
      case 'email':
        router.push('/email/1');
        break;
      case 'call':
        if (activity.status === 'missed') {
          router.push(
            activity.callType === 'video' ? '/video-call/new' : '/voice-call/new'
          );
        }
        break;
    }
  };

  const simulateIncomingCall = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    router.push({
      pathname: '/incoming-call',
      params: {
        handle: '@SarahJ',
        name: 'Sarah Johnson',
        type: 'video',
      },
    });
  };

  // Developer shortcut: Long press on status title to toggle active call simulation
  const toggleActiveCallStatus = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (activeCallStatus === 'none') {
      setActiveCallStatus('video');
    } else if (activeCallStatus === 'video') {
      setActiveCallStatus('voice');
    } else {
      setActiveCallStatus('none');
    }
  };

  const filteredActivities = activities.filter(
    (a) => selectedPriority === 'all' || a.priority === selectedPriority
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Scan line effect */}
      <Animated.View
        style={[
          styles.scanLine,
          {
            transform: [
              {
                translateY: scanLineAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-100, 800],
                }),
              },
            ],
            opacity: scanLineAnim.interpolate({
              inputRange: [0, 0.1, 0.9, 1],
              outputRange: [0, 0.3, 0.3, 0],
            }),
          },
        ]}
      />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>Command Center</Text>
          <NetworkPulseIndicator showLabel={false} size="medium" />
        </View>
        <TouchableOpacity onPress={handleNotifications} style={styles.notificationButton}>
          <Ionicons name="notifications-outline" size={24} color={Colors.text} />
          {unreadCount > 0 && (
            <Animated.View
              style={[
                styles.notificationBadge,
                { transform: [{ scale: notificationPulse }] },
              ]}
            >
              <Text style={styles.notificationBadgeText}>{unreadCount}</Text>
            </Animated.View>
          )}
        </TouchableOpacity>
      </View>

      {/* Persona Toggle */}
      <View style={styles.personaContainer}>
        <PersonaToggle
          activePersona={activePersona}
          onToggle={(persona) => {
            setActivePersona(persona);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          }}
        />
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
        {/* AI Priority Feed - Smart Inbox */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="sparkles" size={16} color={Colors.primary} />
              <Text style={styles.cardTitle}>AI PRIORITY FEED</Text>
              {isAnalyzing && (
                <View style={styles.analyzingBadge}>
                  <Text style={styles.analyzingText}>Analyzing...</Text>
                </View>
              )}
            </View>
            <TouchableOpacity onPress={handleAIAnalyze}>
              <View style={styles.refreshButton}>
                <Ionicons name="refresh" size={16} color={Colors.primary} />
              </View>
            </TouchableOpacity>
          </View>

          {/* Priority Filters */}
          <View style={styles.priorityFilters}>
            <TouchableOpacity
              style={[
                styles.priorityFilter,
                selectedPriority === 'all' && styles.priorityFilterActive,
              ]}
              onPress={() => handlePriorityFilter('all')}
            >
              <Text
                style={[
                  styles.priorityFilterText,
                  selectedPriority === 'all' && styles.priorityFilterTextActive,
                ]}
              >
                All
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.priorityFilter,
                selectedPriority === 'high' && styles.priorityFilterActiveHigh,
              ]}
              onPress={() => handlePriorityFilter('high')}
            >
              <View style={[styles.priorityDot, { backgroundColor: Colors.error }]} />
              <Text
                style={[
                  styles.priorityFilterText,
                  selectedPriority === 'high' && styles.priorityFilterTextActive,
                ]}
              >
                High ({priorityCounts.high})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.priorityFilter,
                selectedPriority === 'general' && styles.priorityFilterActiveGeneral,
              ]}
              onPress={() => handlePriorityFilter('general')}
            >
              <View style={[styles.priorityDot, { backgroundColor: Colors.primary }]} />
              <Text
                style={[
                  styles.priorityFilterText,
                  selectedPriority === 'general' && styles.priorityFilterTextActive,
                ]}
              >
                General ({priorityCounts.general})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.priorityFilter,
                selectedPriority === 'social' && styles.priorityFilterActiveSocial,
              ]}
              onPress={() => handlePriorityFilter('social')}
            >
              <View style={[styles.priorityDot, { backgroundColor: Colors.success }]} />
              <Text
                style={[
                  styles.priorityFilterText,
                  selectedPriority === 'social' && styles.priorityFilterTextActive,
                ]}
              >
                Social ({priorityCounts.social})
              </Text>
            </TouchableOpacity>
          </View>

          {isAnalyzing ? (
            <View style={styles.analyzingContainer}>
              <AIThinkingIndicator
                visible={true}
                variant="scan"
                size="medium"
                label="Analyzing inbox with AI..."
              />
            </View>
          ) : (
            <View style={styles.activityList}>
              {filteredActivities.map((activity) => (
                <TouchableOpacity
                  key={activity.id}
                  style={styles.activityItem}
                  onPress={() => navigateToActivity(activity)}
                >
                  <View style={styles.activityIconContainer}>
                    <Animated.View
                      style={[
                        styles.activityGlow,
                        {
                          backgroundColor: getStatusColor(activity.status),
                          opacity: activity.status !== 'active' ? 0 : glowAnim,
                        },
                      ]}
                    />
                    <View
                      style={[
                        styles.activityIcon,
                        activity.status === 'unread' && styles.activityIconUnread,
                        activity.status === 'missed' && styles.activityIconMissed,
                      ]}
                    >
                      <Ionicons
                        name={getActivityIcon(activity)}
                        size={18}
                        color={
                          activity.status === 'unread'
                            ? Colors.primary
                            : activity.status === 'missed'
                            ? Colors.error
                            : Colors.primary
                        }
                      />
                    </View>
                    {(activity.status === 'unread' || activity.status === 'missed') && (
                      <Animated.View
                        style={[
                          styles.unreadDot,
                          {
                            backgroundColor: getStatusColor(activity.status),
                            transform: [{ scale: notificationPulse }],
                          },
                        ]}
                      />
                    )}
                  </View>
                  <View style={styles.activityContent}>
                    <View style={styles.activityTopRow}>
                      <Text style={styles.activityHandle}>{activity.handle}</Text>
                      {activity.priority && (
                        <View
                          style={[
                            styles.priorityBadge,
                            { backgroundColor: getPriorityColor(activity.priority) + '20' },
                          ]}
                        >
                          <View
                            style={[
                              styles.priorityBadgeDot,
                              { backgroundColor: getPriorityColor(activity.priority) },
                            ]}
                          />
                          <Text
                            style={[
                              styles.priorityBadgeText,
                              { color: getPriorityColor(activity.priority) },
                            ]}
                          >
                            {activity.priority.charAt(0).toUpperCase() + activity.priority.slice(1)}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.activityText} numberOfLines={1}>
                      {activity.preview}
                    </Text>
                  </View>
                  <Text style={styles.activityTime}>
                    {activity.timestamp.toLocaleTimeString('en-US', {
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </BlurView>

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
              <Animated.View
                style={[
                  styles.onlineIndicator,
                  { opacity: glowAnim },
                ]}
              />
            </View>
            <View style={styles.pingInfo}>
              <Text style={styles.handleText}>@SarahJ</Text>
              <Text style={styles.pingMessage}>Project sync in 5m? ⚡</Text>
            </View>
            <TouchableOpacity style={styles.quickReply} onPress={handleQuickReply}>
              <Text style={styles.quickReplyText}>Quick Reply</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </BlurView>

        {/* Communication Status */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <TouchableOpacity
              onLongPress={toggleActiveCallStatus}
              activeOpacity={0.7}
              style={styles.cardTitleRow}
            >
              <Animated.View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: activeCallStatus !== 'none' ? Colors.success : Colors.primary,
                    opacity: activeCallStatus !== 'none' ? activeCallGlow : glowAnim,
                  },
                ]}
              />
              <Text style={styles.cardTitle}>COMMUNICATION STATUS</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={simulateIncomingCall}>
              <Ionicons name="add-circle" size={24} color={Colors.primary} />
            </TouchableOpacity>
          </View>

          {/* Active Call Banner */}
          {activeCallStatus !== 'none' && (
            <Animated.View style={[styles.activeCallBanner, { opacity: activeCallGlow }]}>
              <View style={styles.activeCallContent}>
                <Animated.View
                  style={[
                    styles.activeCallPulse,
                    { transform: [{ scale: notificationPulse }] },
                  ]}
                >
                  <Ionicons
                    name={activeCallStatus === 'video' ? 'videocam' : 'call'}
                    size={18}
                    color={Colors.success}
                  />
                </Animated.View>
                <Text style={styles.activeCallText}>
                  {activeCallStatus === 'video' ? 'Video Call Active' : 'Voice Call Active'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.returnToCallButton}
                onPress={() =>
                  router.push(activeCallStatus === 'video' ? '/video-call/active' : '/voice-call/active')
                }
              >
                <Text style={styles.returnToCallText}>Return</Text>
              </TouchableOpacity>
            </Animated.View>
          )}

          <View style={styles.statusGrid}>
            <View style={styles.statusItem}>
              <View style={[styles.statusIcon, { backgroundColor: Colors.success + '20' }]}>
                <Ionicons name="checkmark-circle" size={24} color={Colors.success} />
              </View>
              <Text style={styles.statusValue}>Online</Text>
              <Text style={styles.statusLabel}>Status</Text>
            </View>

            <View style={styles.statusItem}>
              <Animated.View
                style={[
                  styles.statusIcon,
                  {
                    backgroundColor: Colors.primary + '20',
                    transform: [{ scale: unreadCount > 0 ? notificationPulse : 1 }],
                  },
                ]}
              >
                <Ionicons name="mail-unread" size={24} color={Colors.primary} />
              </Animated.View>
              <Text style={styles.statusValue}>{unreadCount}</Text>
              <Text style={styles.statusLabel}>Unread</Text>
            </View>

            <View style={styles.statusItem}>
              <View style={[styles.statusIcon, { backgroundColor: Colors.error + '20' }]}>
                <Ionicons name="call" size={24} color={Colors.error} />
              </View>
              <Text style={styles.statusValue}>1</Text>
              <Text style={styles.statusLabel}>Missed</Text>
            </View>
          </View>

          {/* Line Status Indicators */}
          <View style={styles.lineStatusContainer}>
            <View style={styles.lineStatusItem}>
              <View style={styles.lineIndicator}>
                <Animated.View
                  style={[
                    styles.lineIndicatorDot,
                    {
                      backgroundColor:
                        activeCallStatus === 'video' ? Colors.success : Colors.textMuted,
                      opacity: activeCallStatus === 'video' ? activeCallGlow : 0.5,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.lineLabel,
                    activeCallStatus === 'video' && styles.lineLabelActive,
                  ]}
                >
                  Line 1
                </Text>
              </View>
              <Text style={styles.lineStatus}>
                {activeCallStatus === 'video' ? 'Video Active' : 'Available'}
              </Text>
            </View>

            <View style={styles.lineStatusItem}>
              <View style={styles.lineIndicator}>
                <Animated.View
                  style={[
                    styles.lineIndicatorDot,
                    {
                      backgroundColor:
                        activeCallStatus === 'voice' ? Colors.success : Colors.textMuted,
                      opacity: activeCallStatus === 'voice' ? activeCallGlow : 0.5,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.lineLabel,
                    activeCallStatus === 'voice' && styles.lineLabelActive,
                  ]}
                >
                  Line 2
                </Text>
              </View>
              <Text style={styles.lineStatus}>
                {activeCallStatus === 'voice' ? 'Voice Active' : 'Available'}
              </Text>
            </View>
          </View>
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

        {/* Phase 5: Discovery Matrix & Smart Routing */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>MISSION CONTROL</Text>
            <Ionicons name="rocket" size={20} color={Colors.primary} />
          </View>

          <View style={styles.missionControlGrid}>
            <TouchableOpacity
              style={styles.missionControlButton}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                router.push('/smart-routing');
              }}
            >
              <View style={[styles.missionControlIcon, { backgroundColor: Colors.primary + '20' }]}>
                <Ionicons name="git-branch" size={24} color={Colors.primary} />
              </View>
              <Text style={styles.missionControlText}>Smart Routing</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.missionControlButton}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                router.push('/discovery-matrix');
              }}
            >
              <View style={[styles.missionControlIcon, { backgroundColor: Colors.securityGreen + '20' }]}>
                <Ionicons name="globe" size={24} color={Colors.securityGreen} />
              </View>
              <Text style={styles.missionControlText}>Discovery</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.missionControlButton}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                router.push('/privacy-firewall');
              }}
            >
              <View style={[styles.missionControlIcon, { backgroundColor: Colors.warningAmber + '20' }]}>
                <Ionicons name="shield-checkmark" size={24} color={Colors.warningAmber} />
              </View>
              <Text style={styles.missionControlText}>Privacy</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.missionControlButton}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                router.push('/ai-intelligence-reports');
              }}
            >
              <View style={[styles.missionControlIcon, { backgroundColor: Colors.primary + '20' }]}>
                <Ionicons name="analytics" size={24} color={Colors.primary} />
              </View>
              <Text style={styles.missionControlText}>AI Reports</Text>
            </TouchableOpacity>
          </View>
        </BlurView>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.quickActionButton}
            onPress={() => router.push('/(tabs)/chats')}
          >
            <View style={styles.quickActionIconContainer}>
              <Ionicons name="chatbubbles-outline" size={24} color={Colors.primary} />
            </View>
            <Text style={styles.quickActionText}>New Chat</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionButton}
            onPress={() => router.push('/voice-call/new')}
          >
            <View style={styles.quickActionIconContainer}>
              <Ionicons name="call-outline" size={24} color={Colors.primary} />
            </View>
            <Text style={styles.quickActionText}>Voice Call</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionButton}
            onPress={() => router.push('/video-call/new')}
          >
            <View style={styles.quickActionIconContainer}>
              <Ionicons name="videocam-outline" size={24} color={Colors.primary} />
            </View>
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
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
    zIndex: 100,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  title: {
    ...Typography.h1,
    color: Colors.text,
  },
  notificationButton: {
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.error,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationBadgeText: {
    ...Typography.caption,
    fontSize: 10,
    color: Colors.text,
    fontWeight: '700',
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
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  cardTitle: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  analyzingBadge: {
    backgroundColor: Colors.primary + '20',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    marginLeft: Spacing.sm,
  },
  analyzingText: {
    ...Typography.caption,
    color: Colors.primary,
    fontSize: 10,
  },
  refreshButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  priorityFilters: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginBottom: Spacing.md,
    flexWrap: 'wrap',
  },
  priorityFilter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  priorityFilterActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  priorityFilterActiveHigh: {
    backgroundColor: Colors.error,
    borderColor: Colors.error,
  },
  priorityFilterActiveGeneral: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  priorityFilterActiveSocial: {
    backgroundColor: Colors.success,
    borderColor: Colors.success,
  },
  priorityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  priorityFilterText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  priorityFilterTextActive: {
    color: Colors.background,
  },
  analyzingContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
  },
  activityList: {
    gap: Spacing.xs,
  },
  statusGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statusItem: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  statusIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusValue: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  statusLabel: {
    ...Typography.caption,
    color: Colors.textMuted,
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
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: Colors.success,
    borderWidth: 2,
    borderColor: Colors.background,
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
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  activityIconContainer: {
    position: 'relative',
    marginRight: Spacing.md,
  },
  activityGlow: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    top: -2,
    left: -2,
  },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activityIconUnread: {
    backgroundColor: Colors.primary + '20',
    borderWidth: 1,
    borderColor: Colors.primary + '40',
  },
  activityIconMissed: {
    backgroundColor: Colors.error + '20',
    borderWidth: 1,
    borderColor: Colors.error + '40',
  },
  unreadDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: Colors.background,
  },
  activityContent: {
    flex: 1,
  },
  activityTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: 2,
  },
  activityHandle: {
    ...Typography.bodySmall,
    color: Colors.text,
    fontWeight: '600',
  },
  priorityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 1,
    borderRadius: BorderRadius.sm,
  },
  priorityBadgeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  priorityBadgeText: {
    ...Typography.caption,
    fontSize: 9,
    fontWeight: '600',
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
  personaContainer: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  missionControlGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  missionControlButton: {
    flex: 1,
    minWidth: '47%',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  missionControlIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  missionControlText: {
    ...Typography.bodySmall,
    color: Colors.text,
    fontWeight: '600',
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
  quickActionIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.primary + '40',
    marginBottom: Spacing.xs,
  },
  quickActionText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  activeCallBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.success + '15',
    borderWidth: 1,
    borderColor: Colors.success + '40',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  activeCallContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  activeCallPulse: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.success + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeCallText: {
    ...Typography.body,
    color: Colors.success,
    fontWeight: '600',
  },
  returnToCallButton: {
    backgroundColor: Colors.success,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  returnToCallText: {
    ...Typography.bodySmall,
    color: Colors.background,
    fontWeight: '600',
  },
  lineStatusContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  lineStatusItem: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  lineIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  lineIndicatorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    shadowColor: Colors.success,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
  },
  lineLabel: {
    ...Typography.bodySmall,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  lineLabelActive: {
    color: Colors.success,
  },
  lineStatus: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
});
