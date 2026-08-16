import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { safeBack } from '@/lib/routes';
import { useState, useRef, useEffect } from 'react';
import * as Haptics from 'expo-haptics';
import { webrtcService, CallState } from '@/lib/webrtc';
import { useUser } from '@/hooks/useUser';
import { useUserProfile } from '@/hooks/useUserProfile';
import { useSIPClient } from '@/hooks/useSIPClient';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface CallerInfo {
  handle: string;
  name: string;
  avatar?: string;
  callType: 'voice' | 'video';
}

export default function IncomingCallScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    callerId?: string;
    callType?: 'voice' | 'video';
    callId?: string;
    handle?: string;
    name?: string;
    type?: 'voice' | 'video';
  }>();

  const { user } = useUser();
  const { profile: callerProfile, isLoading: isProfileLoading } = useUserProfile(params.callerId || '');
  
  // SIP Client Integration
  const {
    incomingCall,
    answerCall: sipAnswerCall,
    rejectCall: sipRejectCall,
  } = useSIPClient();

  // Resolve caller display info — prefer DB profile, then route params, then SIP info.
  const callerHandle = callerProfile?.handle
    ? `@${callerProfile.handle}`
    : params.handle || incomingCall?.callerInfo || (isProfileLoading ? '' : '@unknown');

  const callerName = callerProfile?.full_name
    || params.name
    || incomingCall?.callerInfo
    || (isProfileLoading ? 'Resolving…' : 'Unknown Caller');

  const callerInfo: CallerInfo = {
    handle: callerHandle,
    name: callerName,
    avatar: callerProfile?.avatar_url ?? undefined,
    callType: (params.type || params.callType || 'voice') as 'voice' | 'video',
  };

  const [isRinging, setIsRinging] = useState(true);
  const [callState] = useState<CallState>('ringing');
  void callState;
  const [isSIPCall, setIsSIPCall] = useState(false);
  
  // Detect if this is a SIP incoming call
  useEffect(() => {
    if (incomingCall) {
      setIsSIPCall(true);
      setIsRinging(true);
    }
  }, [incomingCall]);

  // Animation refs
  const pulseAnim1 = useRef(new Animated.Value(1)).current;
  const pulseAnim2 = useRef(new Animated.Value(1)).current;
  const pulseAnim3 = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0.3)).current;
  const avatarBounce = useRef(new Animated.Value(1)).current;

  // Haptic ringing pattern
  useEffect(() => {
    let hapticInterval: ReturnType<typeof setInterval>;

    if (isRinging) {
      // Custom haptic ringing pattern
      const playHapticRing = async () => {
        // Double vibration pattern like a phone ring
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        setTimeout(async () => {
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }, 100);
        setTimeout(async () => {
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        }, 200);
        setTimeout(async () => {
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }, 300);
      };

      playHapticRing();
      hapticInterval = setInterval(playHapticRing, 2000);
    }

    return () => {
      if (hapticInterval) clearInterval(hapticInterval);
    };
  }, [isRinging]);

  // Pulse animations for ripple effect
  useEffect(() => {
    const createPulseAnimation = (anim: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.parallel([
            Animated.timing(anim, {
              toValue: 2.5,
              duration: 2000,
              useNativeDriver: true,
            }),
          ]),
          Animated.timing(anim, {
            toValue: 1,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );
    };

    createPulseAnimation(pulseAnim1, 0).start();
    createPulseAnimation(pulseAnim2, 600).start();
    createPulseAnimation(pulseAnim3, 1200).start();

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

    // Avatar bounce
    Animated.loop(
      Animated.sequence([
        Animated.timing(avatarBounce, {
          toValue: 1.05,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(avatarBounce, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Slide animation for swipe hint
    Animated.loop(
      Animated.sequence([
        Animated.timing(slideAnim, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [avatarBounce, glowAnim, pulseAnim1, pulseAnim2, pulseAnim3, slideAnim]);

  const handleAccept = async () => {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setIsRinging(false);

    if (isSIPCall) {
      // Answer SIP call
      try {
        const hasVideo = callerInfo.callType === 'video';
        await sipAnswerCall(hasVideo);
        
        // Navigate to appropriate call screen
        // Note: For SIP calls, we use a generic ID since the SIP hook manages the call
        if (hasVideo) {
          router.replace('/video-call/sip-active');
        } else {
          router.replace('/voice-call/sip-active');
        }
      } catch (error) {
        console.error('[IncomingCall] Failed to answer SIP call:', error);
        setTimeout(() => {
          safeBack();
        }, 1000);
      }
    } else {
      // Answer WebRTC call
      if (!user || !params.callerId) return;

      // Navigate to appropriate call screen
      // The call screen will handle answering the call via WebRTC
      if (callerInfo.callType === 'video') {
        router.replace(`/video-call/${params.callerId}`);
      } else {
        router.replace(`/voice-call/${params.callerId}`);
      }
    }
  };

  const handleDecline = async () => {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    setIsRinging(false);

    if (isSIPCall) {
      // Reject SIP call
      try {
        await sipRejectCall();
      } catch (error) {
        console.error('[IncomingCall] Failed to reject SIP call:', error);
      }
    } else {
      // Reject WebRTC call
      try {
        if (params.callerId) {
          await webrtcService.rejectCall(params.callerId, callerInfo.handle, callerInfo.callType);
        }
      } catch (error) {
        console.error('Error rejecting call:', error);
      } finally {
        webrtcService.clearPendingOffer();
      }
    }
    
    setTimeout(() => {
      safeBack();
    }, 500);
  };

  const opacity1 = pulseAnim1.interpolate({
    inputRange: [1, 2.5],
    outputRange: [0.6, 0],
  });

  const opacity2 = pulseAnim2.interpolate({
    inputRange: [1, 2.5],
    outputRange: [0.5, 0],
  });

  const opacity3 = pulseAnim3.interpolate({
    inputRange: [1, 2.5],
    outputRange: [0.4, 0],
  });

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Background gradient effect */}
      <View style={styles.backgroundGradient} />

      {/* Pulse rings */}
      <View style={styles.pulseContainer}>
        <Animated.View
          style={[
            styles.pulseRing,
            {
              transform: [{ scale: pulseAnim1 }],
              opacity: opacity1,
            },
          ]}
        />
        <Animated.View
          style={[
            styles.pulseRing,
            {
              transform: [{ scale: pulseAnim2 }],
              opacity: opacity2,
            },
          ]}
        />
        <Animated.View
          style={[
            styles.pulseRing,
            {
              transform: [{ scale: pulseAnim3 }],
              opacity: opacity3,
            },
          ]}
        />
      </View>

      {/* Main content */}
      <View style={[styles.content, { paddingTop: insets.top + Spacing.xl }]}>
        {/* Call type indicator */}
        <BlurView intensity={40} tint="dark" style={styles.callTypeCard}>
          <Animated.View style={{ opacity: glowAnim }}>
            <Ionicons
              name={callerInfo.callType === 'video' ? 'videocam' : 'call'}
              size={18}
              color={Colors.primary}
            />
          </Animated.View>
          <Text style={styles.callTypeText}>
            Incoming {callerInfo.callType === 'video' ? 'Video' : 'Voice'} Call
          </Text>
        </BlurView>

        {/* Caller info */}
        <View style={styles.callerSection}>
          <Animated.View
            style={[
              styles.avatarContainer,
              { transform: [{ scale: avatarBounce }] },
            ]}
          >
            <Animated.View
              style={[styles.avatarGlow, { opacity: glowAnim }]}
            />
            <View style={styles.avatar}>
              {callerInfo.avatar ? (
                <Image
                  source={{ uri: callerInfo.avatar }}
                  style={styles.avatarImage}
                  contentFit="cover"
                  transition={300}
                />
              ) : callerInfo.name && callerInfo.name !== 'Resolving…' && callerInfo.name !== 'Unknown Caller' ? (
                <Text style={styles.avatarInitials}>
                  {callerInfo.name
                    .split(' ')
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase())
                    .join('')}
                </Text>
              ) : (
                <Ionicons name="person" size={64} color={Colors.primary} />
              )}
            </View>
          </Animated.View>

          <Text style={styles.callerName}>{callerInfo.name}</Text>
          <Text style={styles.callerHandle}>{callerInfo.handle}</Text>
        </View>

        {/* Call actions */}
        <View style={[styles.actionsContainer, { paddingBottom: insets.bottom + Spacing.xxl }]}>
          {/* Quick actions */}
          <View style={styles.quickActions}>
            <TouchableOpacity style={styles.quickActionButton}>
              <BlurView intensity={40} tint="dark" style={styles.quickActionBlur}>
                <Ionicons name="chatbubble" size={24} color={Colors.text} />
              </BlurView>
              <Text style={styles.quickActionText}>Message</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.quickActionButton}>
              <BlurView intensity={40} tint="dark" style={styles.quickActionBlur}>
                <Ionicons name="alarm" size={24} color={Colors.text} />
              </BlurView>
              <Text style={styles.quickActionText}>Remind</Text>
            </TouchableOpacity>
          </View>

          {/* Main call buttons */}
          <View style={styles.mainActions}>
            {/* Decline */}
            <TouchableOpacity
              style={styles.declineButton}
              onPress={handleDecline}
              activeOpacity={0.8}
            >
              <Ionicons name="close" size={36} color={Colors.text} />
            </TouchableOpacity>

            {/* Accept */}
            <TouchableOpacity
              style={styles.acceptButton}
              onPress={handleAccept}
              activeOpacity={0.8}
            >
              <Ionicons
                name={callerInfo.callType === 'video' ? 'videocam' : 'call'}
                size={36}
                color={Colors.background}
              />
            </TouchableOpacity>
          </View>

          {/* Slide hint */}
          <View style={styles.slideHint}>
            <Animated.View
              style={[
                styles.slideIndicator,
                {
                  transform: [
                    {
                      translateX: slideAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-20, 20],
                      }),
                    },
                  ],
                  opacity: slideAnim.interpolate({
                    inputRange: [0, 0.5, 1],
                    outputRange: [0.3, 1, 0.3],
                  }),
                },
              ]}
            >
              <Ionicons name="chevron-up" size={20} color={Colors.textSecondary} />
            </Animated.View>
            <Text style={styles.slideText}>Swipe up to answer with video</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  backgroundGradient: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.background,
    opacity: 0.95,
  },
  pulseContainer: {
    position: 'absolute',
    top: SCREEN_HEIGHT * 0.25,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  content: {
    flex: 1,
  },
  callTypeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
    overflow: 'hidden',
    gap: Spacing.sm,
  },
  callTypeText: {
    ...Typography.bodySmall,
    color: Colors.text,
    fontWeight: '600',
  },
  callerSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: Spacing.xxl,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: Spacing.xl,
  },
  avatarGlow: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: Colors.primary,
    top: -10,
    left: -10,
  },
  avatar: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: Colors.primary,
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 80,
  },
  avatarInitials: {
    fontSize: 56,
    fontWeight: '700',
    color: Colors.primary,
    letterSpacing: 2,
  },
  callerName: {
    ...Typography.h1,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  callerHandle: {
    ...Typography.body,
    color: Colors.primary,
  },
  actionsContainer: {
    paddingHorizontal: Spacing.lg,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.xxl,
    marginBottom: Spacing.xl,
  },
  quickActionButton: {
    alignItems: 'center',
  },
  quickActionBlur: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    marginBottom: Spacing.xs,
  },
  quickActionText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  mainActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.xxl * 2,
    marginBottom: Spacing.xl,
  },
  declineButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.error,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.error,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
  },
  acceptButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.success,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.success,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
  },
  slideHint: {
    alignItems: 'center',
  },
  slideIndicator: {
    marginBottom: Spacing.xs,
  },
  slideText: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
});
