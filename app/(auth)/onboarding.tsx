import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Animated,
  Alert,
  ScrollView,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useState, useRef, useEffect } from 'react';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';

type OnboardingStep = 'handle' | 'services' | 'complete';

interface ServiceConnection {
  type: 'email' | 'social';
  icon: string;
  name: string;
  connected: boolean;
}

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<OnboardingStep>('handle');
  const [handle, setHandle] = useState('');
  const [isHandleAvailable, setIsHandleAvailable] = useState<boolean | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const [services, setServices] = useState<ServiceConnection[]>([
    { type: 'email', icon: 'mail', name: 'Email', connected: false },
    { type: 'social', icon: 'logo-twitter', name: 'Twitter', connected: false },
    { type: 'social', icon: 'logo-linkedin', name: 'LinkedIn', connected: false },
    { type: 'social', icon: 'logo-instagram', name: 'Instagram', connected: false },
  ]);

  // Network connection animation
  const connectionAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Pulse animation for active state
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

    // Progress bar animation
    Animated.timing(progressAnim, {
      toValue: step === 'handle' ? 0.33 : step === 'services' ? 0.66 : 1,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [step]);

  const searchHandle = async (searchQuery: string) => {
    if (searchQuery.length < 3) {
      setIsHandleAvailable(null);
      return;
    }

    setIsSearching(true);
    setIsHandleAvailable(null);

    try {
      // Check if Supabase is configured
      const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;

      if (!supabaseUrl) {
        // Fallback to mock search if Supabase not connected
        setTimeout(() => {
          const available = !['admin', 'handle', 'user', 'test'].includes(searchQuery.toLowerCase());
          setIsHandleAvailable(available);
          setIsSearching(false);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }, 800);
        return;
      }

      // Real Supabase search
      const { supabase } = await import('@/lib/supabase');
      if (!supabase) {
        setIsHandleAvailable(true);
        setIsSearching(false);
        return;
      }
      const { data, error } = await supabase
        .from('users')
        .select('handle')
        .eq('handle', searchQuery.toLowerCase())
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        console.error('Error checking handle:', error);
        throw error;
      }

      const available = !data;
      setIsHandleAvailable(available);
      setIsSearching(false);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (error) {
      console.error('Error searching handle:', error);
      setIsSearching(false);
      // Fallback to available for demo purposes
      setIsHandleAvailable(true);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (handle) {
        searchHandle(handle);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [handle]);

  const claimHandle = async () => {
    if (!isHandleAvailable || !handle) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // Animate connection lines
    Animated.timing(connectionAnim, {
      toValue: 1,
      duration: 1000,
      useNativeDriver: true,
    }).start(async () => {
      try {
        // Save handle to Supabase if configured
        const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
        if (supabaseUrl) {
          const { supabase } = await import('@/lib/supabase');
          if (!supabase) throw new Error('Supabase client not available');

          // Get current user
          const { data: { user } } = await supabase.auth.getUser();

          if (user) {
            // Create or update user record with handle
            const { error } = await supabase
              .from('users')
              .upsert({
                id: user.id,
                handle: handle.toLowerCase(),
                full_name: user.user_metadata.full_name || handle,
                verified: false,
                ghost_mode: false,
                ping_level: 'connections',
                biometric_enabled: false,
              });

            if (error) {
              console.error('Error claiming handle:', error);
            }
          }
        }
      } catch (error) {
        console.error('Error saving handle:', error);
      }

      setStep('services');
    });
  };

  const connectService = (index: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newServices = [...services];
    newServices[index].connected = !newServices[index].connected;
    setServices(newServices);
  };

  const completeOnboarding = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setStep('complete');

    // Redirect to main app after animation
    setTimeout(() => {
      router.replace('/(tabs)');
    }, 2000);
  };

  const renderHandleStep = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepHeader}>
        <Ionicons name="flash" size={48} color={Colors.primary} />
        <Text style={styles.stepTitle}>Claim Your @Handle</Text>
        <Text style={styles.stepSubtitle}>
          Your unique identity across all communication channels
        </Text>
      </View>

      <BlurView intensity={20} tint="dark" style={styles.searchCard}>
        <View style={styles.handleInputContainer}>
          <Text style={styles.handlePrefix}>@</Text>
          <TextInput
            style={styles.handleInput}
            placeholder="yourhandle"
            placeholderTextColor={Colors.textMuted}
            value={handle}
            onChangeText={setHandle}
            autoCapitalize="none"
            autoFocus
          />
          {isSearching && (
            <Animated.View style={{ transform: [{ rotate: '0deg' }] }}>
              <Ionicons name="sync" size={20} color={Colors.primary} />
            </Animated.View>
          )}
          {isHandleAvailable === true && (
            <Ionicons name="checkmark-circle" size={24} color={Colors.success} />
          )}
          {isHandleAvailable === false && (
            <Ionicons name="close-circle" size={24} color={Colors.error} />
          )}
        </View>

        {isHandleAvailable === true && (
          <View style={styles.availableContainer}>
            <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
            <Text style={styles.availableText}>@{handle} is available!</Text>
          </View>
        )}

        {isHandleAvailable === false && (
          <View style={styles.unavailableContainer}>
            <Ionicons name="close-circle" size={20} color={Colors.error} />
            <Text style={styles.unavailableText}>@{handle} is already taken</Text>
          </View>
        )}

        <Text style={styles.handleHint}>
          Choose wisely. This will be your identity across all services.
        </Text>
      </BlurView>

      <TouchableOpacity
        style={[
          styles.primaryButton,
          (!isHandleAvailable || !handle) && styles.primaryButtonDisabled,
        ]}
        onPress={claimHandle}
        disabled={!isHandleAvailable || !handle}
      >
        <Text style={styles.primaryButtonText}>CLAIM HANDLE</Text>
        <Ionicons name="arrow-forward" size={20} color={Colors.background} />
      </TouchableOpacity>
    </View>
  );

  const renderServicesStep = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepHeader}>
        <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
          <Ionicons name="link" size={48} color={Colors.primary} />
        </Animated.View>
        <Text style={styles.stepTitle}>Service Linking Hub</Text>
        <Text style={styles.stepSubtitle}>
          Connect your communication channels to @{handle}
        </Text>
      </View>

      <ScrollView
        style={styles.servicesScroll}
        showsVerticalScrollIndicator={false}
      >
        {services.map((service, index) => (
          <TouchableOpacity
            key={index}
            style={styles.serviceCard}
            onPress={() => connectService(index)}
          >
            <BlurView intensity={20} tint="dark" style={styles.serviceCardInner}>
              <View style={styles.serviceInfo}>
                <View
                  style={[
                    styles.serviceIcon,
                    service.connected && styles.serviceIconConnected,
                  ]}
                >
                  <Ionicons
                    name={service.icon as any}
                    size={24}
                    color={service.connected ? Colors.primary : Colors.textMuted}
                  />
                </View>
                <View style={styles.serviceDetails}>
                  <Text style={styles.serviceName}>{service.name}</Text>
                  <Text style={styles.serviceType}>
                    {service.type === 'email' ? 'Email Service' : 'Social Media'}
                  </Text>
                </View>
              </View>

              {service.connected ? (
                <View style={styles.connectedBadge}>
                  <Ionicons name="checkmark" size={16} color={Colors.background} />
                  <Text style={styles.connectedText}>Connected</Text>
                </View>
              ) : (
                <View style={styles.connectButton}>
                  <Text style={styles.connectButtonText}>Connect</Text>
                </View>
              )}

              {/* Connection Animation */}
              {service.connected && (
                <Animated.View
                  style={[
                    styles.connectionLine,
                    {
                      opacity: connectionAnim,
                      transform: [
                        {
                          scaleX: connectionAnim,
                        },
                      ],
                    },
                  ]}
                />
              )}
            </BlurView>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={styles.serviceActions}>
        <TouchableOpacity
          style={styles.skipButton}
          onPress={completeOnboarding}
        >
          <Text style={styles.skipButtonText}>Skip for now</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.primaryButton,
            !services.some((s) => s.connected) && styles.primaryButtonDisabled,
          ]}
          onPress={completeOnboarding}
          disabled={!services.some((s) => s.connected)}
        >
          <Text style={styles.primaryButtonText}>INITIALIZE</Text>
          <Ionicons name="rocket" size={20} color={Colors.background} />
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderCompleteStep = () => (
    <View style={styles.completeContent}>
      <Animated.View
        style={[
          styles.completeIcon,
          { transform: [{ scale: pulseAnim }] },
        ]}
      >
        <Ionicons name="checkmark-circle" size={80} color={Colors.success} />
      </Animated.View>
      <Text style={styles.completeTitle}>Command Center Initialized</Text>
      <Text style={styles.completeSubtitle}>
        Welcome to Handle, @{handle}
      </Text>
      <Text style={styles.completeText}>
        Your unified communication hub is ready
      </Text>
    </View>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Progress Bar */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <Animated.View
            style={[
              styles.progressFill,
              {
                width: progressAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0%', '100%'],
                }),
              },
            ]}
          />
        </View>
        <Text style={styles.progressText}>
          {step === 'handle' ? 'Step 1 of 3' : step === 'services' ? 'Step 2 of 3' : 'Complete'}
        </Text>
      </View>

      {/* Content */}
      {step === 'handle' && renderHandleStep()}
      {step === 'services' && renderServicesStep()}
      {step === 'complete' && renderCompleteStep()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  progressContainer: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  progressBar: {
    height: 4,
    backgroundColor: Colors.surface,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: Spacing.sm,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  progressText: {
    ...Typography.caption,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  stepContent: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
  },
  stepHeader: {
    alignItems: 'center',
    marginTop: Spacing.xxl,
    marginBottom: Spacing.xl,
  },
  stepTitle: {
    ...Typography.h1,
    color: Colors.text,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  stepSubtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: Spacing.lg,
  },
  searchCard: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    marginBottom: Spacing.xl,
  },
  handleInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  handlePrefix: {
    ...Typography.h2,
    color: Colors.primary,
    marginRight: Spacing.xs,
  },
  handleInput: {
    flex: 1,
    height: 56,
    color: Colors.text,
    fontSize: 20,
    fontWeight: '600',
  },
  availableContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.sm,
  },
  availableText: {
    ...Typography.body,
    color: Colors.success,
    marginLeft: Spacing.sm,
    fontWeight: '600',
  },
  unavailableContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.sm,
  },
  unavailableText: {
    ...Typography.body,
    color: Colors.error,
    marginLeft: Spacing.sm,
    fontWeight: '600',
  },
  handleHint: {
    ...Typography.caption,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  servicesScroll: {
    flex: 1,
    marginBottom: Spacing.lg,
  },
  serviceCard: {
    marginBottom: Spacing.md,
  },
  serviceCardInner: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  serviceInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  serviceIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  serviceIconConnected: {
    backgroundColor: Colors.surfaceLight,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  serviceDetails: {
    flex: 1,
  },
  serviceName: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 2,
  },
  serviceType: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  connectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    gap: Spacing.xs,
  },
  connectedText: {
    ...Typography.caption,
    color: Colors.background,
    fontWeight: '700',
  },
  connectButton: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  connectButtonText: {
    ...Typography.bodySmall,
    color: Colors.primary,
    fontWeight: '600',
  },
  connectionLine: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: Colors.primary,
  },
  serviceActions: {
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  primaryButton: {
    flexDirection: 'row',
    backgroundColor: Colors.primary,
    height: 56,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  primaryButtonDisabled: {
    opacity: 0.4,
  },
  primaryButtonText: {
    ...Typography.body,
    color: Colors.background,
    fontWeight: '700',
    letterSpacing: 1,
  },
  skipButton: {
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  skipButtonText: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  completeContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
  },
  completeIcon: {
    marginBottom: Spacing.xl,
  },
  completeTitle: {
    ...Typography.h1,
    color: Colors.text,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  completeSubtitle: {
    ...Typography.h3,
    color: Colors.primary,
    marginBottom: Spacing.lg,
    textAlign: 'center',
  },
  completeText: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
});
