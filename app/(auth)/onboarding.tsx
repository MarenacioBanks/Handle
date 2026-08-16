import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  ScrollView,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useState, useRef, useEffect } from 'react';
import { HandleInput } from '@/components/HandleInput';
import { useUser } from '@/hooks/useUser';
import { handleRegistry } from '@/lib/handle-registry';
import { validateHandleFormat } from '@/lib/handle-validation';
import { supabase } from '@/lib/supabase';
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
  const { user, isLoading: isUserLoading } = useUser();

  // If user is already signed in and has claimed a handle, skip straight to the app.
  useEffect(() => {
    if (!isUserLoading && user?.handle && !user.handle.startsWith('user_')) {
      router.replace('/(tabs)');
    }
  }, [user, isUserLoading]);

  // Combined auth + handle claim 
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [handle, setHandle] = useState('');
  const [isHandleValid, setIsHandleValid] = useState(false);
  const [reservedHandle, setReservedHandle] = useState<string | null>(null);
  const [isReserving, setIsReserving] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);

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
  }, [step, progressAnim, pulseAnim]);

  // Reserve a valid handle during onboarding so another user can't take it mid-flow.
  useEffect(() => {
    if (step !== 'handle') return;
    if (!user?.id) return;

    let cancelled = false;
    let refreshTimer: ReturnType<typeof setInterval> | null = null;

    const run = async () => {
      // Release any existing reservation if handle becomes invalid or cleared.
      if (!handle || !isHandleValid) {
        if (reservedHandle) {
          await handleRegistry.releaseHandleReservation(reservedHandle, user.id);
          if (!cancelled) setReservedHandle(null);
        }
        return;
      }

      // If user typed a new valid handle, release the old one before reserving the new one.
      if (reservedHandle && reservedHandle !== handle) {
        await handleRegistry.releaseHandleReservation(reservedHandle, user.id);
        if (!cancelled) setReservedHandle(null);
      }

      if (reservedHandle === handle) {
        return;
      }

      setIsReserving(true);
      try {
        const ok = await handleRegistry.reserveHandle(handle, user.id, 15);
        if (!cancelled) {
          setReservedHandle(ok ? handle : null);
        }
      } finally {
        if (!cancelled) setIsReserving(false);
      }
    };

    const debounce = setTimeout(() => {
      run().catch((e) => console.warn('[Onboarding] reserveHandle failed:', e));
    }, 400);

    // Periodically refresh reservation while on this step.
    if (handle && isHandleValid) {
      refreshTimer = setInterval(() => {
        handleRegistry.reserveHandle(handle, user.id, 15).catch(() => undefined);
      }, 7 * 60 * 1000);
    }

    return () => {
      cancelled = true;
      clearTimeout(debounce);
      if (refreshTimer) clearInterval(refreshTimer);
    };
    // reservedHandle intentionally included to allow release/re-reserve behavior.
  }, [step, user?.id, handle, isHandleValid, reservedHandle]);

  // On leaving the handle step or unmount, release reservation best-effort.
  useEffect(() => {
    return () => {
      if (user?.id && reservedHandle) {
        handleRegistry.releaseHandleReservation(reservedHandle, user.id).catch(() => undefined);
      }
    };
  }, [user?.id, reservedHandle]);

  const ensureUserRow = async (userId: string) => {
    if (!supabase) return;

    // Check whether a row exists
    const { data: existing, error: existingError } = await supabase
      .from('users')
      .select('id')
      .eq('id', userId)
      .maybeSingle();

    if (existingError && existingError.code !== 'PGRST116') {
      console.warn('[Onboarding] ensureUserRow read failed:', existingError);
      return;
    }

    if (existing?.id) return;

    const compact = userId.replace(/-/g, '').toLowerCase();
    const placeholderHandle = `user_${compact.slice(0, 10)}`;

    const { error: upsertError } = await supabase
      .from('users')
      .upsert(
        {
          id: userId,
          handle: placeholderHandle,
          full_name: fullName || email || 'User',
          email: email || null,
        } as any,
        { onConflict: 'id' }
      );

    if (upsertError) {
      console.warn('[Onboarding] ensureUserRow upsert failed:', upsertError);
    }
  };

  const claimHandle = async () => {
    if (!isHandleValid || !handle) return;
    if (!supabase) {
      Alert.alert('Backend not configured', 'Supabase is not configured for this app.');
      return;
    }
    if (isClaiming) return;

    setIsClaiming(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);

    // Kick off animation, but don't rely on the callback (can be unreliable on web)
    Animated.timing(connectionAnim, {
      toValue: 1,
      duration: 1000,
      useNativeDriver: true,
    }).start();

    try {
      // If user isn't authenticated yet, authenticate inline (combined flow)
      let effectiveUserId = user?.id;

      if (!effectiveUserId) {
        const trimmedEmail = email.trim();

        if (!trimmedEmail || !password) {
          Alert.alert('Sign in required', 'Please enter your email and password to claim a handle.');
          return;
        }

        if (authMode === 'signup') {
          if (!fullName.trim()) {
            Alert.alert('Missing name', 'Please enter your name to create an account.');
            return;
          }
          if (password !== confirmPassword) {
            Alert.alert('Passwords do not match', 'Please confirm your password.');
            return;
          }
          if (password.length < 8) {
            Alert.alert('Password too short', 'Password must be at least 8 characters.');
            return;
          }

          const { data, error } = await supabase.auth.signUp({
            email: trimmedEmail,
            password,
            options: {
              data: {
                full_name: fullName.trim(),
              },
            },
          });

          if (error) {
            Alert.alert('Sign up failed', error.message);
            return;
          }

          // If email confirmations are enabled, there may be no session yet.
          if (!data.session) {
            Alert.alert(
              'Confirm your email',
              'Please check your email to confirm your account, then sign in to claim your handle.'
            );
            setAuthMode('login');
            return;
          }

          effectiveUserId = data.session.user.id;
        } else {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: trimmedEmail,
            password,
          });

          if (error) {
            Alert.alert('Sign in failed', error.message);
            return;
          }

          effectiveUserId = data.user.id;
        }

        // Ensure there is a public.users row before updating handle
        await ensureUserRow(effectiveUserId);
      }

      // 1) Claim/assign handle via registry (enforces format + availability)
      const result = await handleRegistry.registerHandle(effectiveUserId!, handle);
      if (!result.success) {
        console.error('Error claiming handle:', result.error);
        Alert.alert('Unable to claim handle', result.error || 'Unknown error');
        return;
      }

      // 2) Ensure minimal user profile fields exist
      const { error: updateError } = await supabase
        .from('users')
        .update({
          full_name: user?.full_name || fullName.trim() || handle,
          verified: false,
          ghost_mode: false,
          ping_level: 'connections',
          biometric_enabled: false,
        })
        .eq('id', effectiveUserId!);

      if (updateError) {
        console.error('Error updating onboarding profile fields:', updateError);
      }

      setStep('services');
    } catch (error) {
      console.error('Error saving handle:', error);
      Alert.alert('Error', 'Something went wrong while claiming your handle.');
    } finally {
      setIsClaiming(false);
    }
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
    <KeyboardAvoidingView
      style={styles.stepContent}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={styles.handleScroll}
        contentContainerStyle={[
          styles.handleScrollContent,
          { paddingBottom: insets.bottom + Spacing.xl },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      >
        <View style={styles.stepHeader}>
          <Ionicons name="flash" size={48} color={Colors.primary} />
          <Text style={styles.stepTitle}>Claim Your @Handle</Text>
          <Text style={styles.stepSubtitle}>
            Your unique identity across all communication channels
          </Text>
        </View>

        <BlurView intensity={20} tint="dark" style={styles.searchCard}>
          <HandleInput
            value={handle}
            onChangeText={setHandle}
            onValidationChange={setIsHandleValid}
            autoFocus
            reservationState={
              user?.id
                ? isReserving
                  ? 'reserving'
                  : reservedHandle === handle && isHandleValid
                    ? 'reserved'
                    : 'none'
                : 'none'
            }
          />

          <Text style={styles.handleHint}>
            Choose wisely. This will be your identity across all services.
          </Text>

          {/* Combined auth form (shown only when not signed in) */}
          {!user?.id && (
            <View style={styles.authCard}>
              <View style={styles.authModeRow}>
                <TouchableOpacity
                  style={[styles.authModePill, authMode === 'signup' && styles.authModePillActive]}
                  onPress={() => setAuthMode('signup')}
                >
                  <Text style={[styles.authModeText, authMode === 'signup' && styles.authModeTextActive]}>
                    Sign up
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.authModePill, authMode === 'login' && styles.authModePillActive]}
                  onPress={() => setAuthMode('login')}
                >
                  <Text style={[styles.authModeText, authMode === 'login' && styles.authModeTextActive]}>
                    Sign in
                  </Text>
                </TouchableOpacity>
              </View>

              {authMode === 'signup' && (
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Full name</Text>
                  <TextInput
                    style={styles.textInput}
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="Jane Doe"
                    placeholderTextColor={Colors.textMuted}
                    autoCapitalize="words"
                  />
                </View>
              )}

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Email</Text>
                <TextInput
                  style={styles.textInput}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor={Colors.textMuted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Password</Text>
                <TextInput
                  style={styles.textInput}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Minimum 8 characters"
                  placeholderTextColor={Colors.textMuted}
                  secureTextEntry
                  autoCapitalize="none"
                />
              </View>

              {authMode === 'signup' && (
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Confirm password</Text>
                  <TextInput
                    style={styles.textInput}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="Re-enter password"
                    placeholderTextColor={Colors.textMuted}
                    secureTextEntry
                    autoCapitalize="none"
                  />
                </View>
              )}

              <Text style={styles.authHint}>
                {authMode === 'signup'
                  ? 'Create an account, then claim your handle in one step.'
                  : 'Sign in to claim your handle.'}
              </Text>
            </View>
          )}
        </BlurView>

        <TouchableOpacity
          style={[
            styles.primaryButton,
            (!handle ||
              !validateHandleFormat(handle).isValid ||
              isClaiming ||
              (!user?.id && (!email.trim() || !password || (authMode === 'signup' && !fullName.trim())))) &&
              styles.primaryButtonDisabled,
          ]}
          onPress={claimHandle}
          disabled={
            !handle ||
            !validateHandleFormat(handle).isValid ||
            isClaiming ||
            (!user?.id && (!email.trim() || !password || (authMode === 'signup' && !fullName.trim())))
          }
        >
          <Text style={styles.primaryButtonText}>
            {isClaiming ? 'CLAIMING…' : user?.id ? 'CLAIM HANDLE' : authMode === 'signup' ? 'CREATE + CLAIM' : 'SIGN IN + CLAIM'}
          </Text>
          <Ionicons name="arrow-forward" size={20} color={Colors.background} />
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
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
  authCard: {
    marginTop: Spacing.lg,
    paddingTop: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  authModeRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  authModePill: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  authModePillActive: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(0,255,136,0.08)',
  },
  authModeText: {
    ...Typography.body,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  authModeTextActive: {
    color: Colors.primary,
  },
  inputGroup: {
    marginBottom: Spacing.md,
  },
  inputLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  textInput: {
    height: 44,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: Spacing.md,
    color: Colors.text,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  authHint: {
    ...Typography.caption,
    color: Colors.textMuted,
    marginTop: Spacing.xs,
  },
  handleHint: {
    ...Typography.caption,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  handleScroll: {
    flex: 1,
  },
  handleScrollContent: {
    flexGrow: 1,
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
