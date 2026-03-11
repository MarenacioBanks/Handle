import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { safeBack } from '@/lib/routes';
import { useState } from 'react';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';

type PingLevel = 'all' | 'connections' | 'priority';

interface PingLevelOption {
  id: PingLevel;
  name: string;
  description: string;
  icon: string;
}

const PING_LEVELS: PingLevelOption[] = [
  {
    id: 'all',
    name: 'All Users',
    description: 'Anyone can send you high-priority pings',
    icon: 'people',
  },
  {
    id: 'connections',
    name: 'Connections Only',
    description: 'Only your connections can send priority pings',
    icon: 'people-circle',
  },
  {
    id: 'priority',
    name: 'Priority List',
    description: 'Only selected users can send priority pings',
    icon: 'star',
  },
];

export default function SecuritySettings() {
  const insets = useSafeAreaInsets();

  // Mock user settings - replace with real Supabase data
  const [ghostMode, setGhostMode] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(true);
  const [pingLevel, setPingLevel] = useState<PingLevel>('connections');
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [publicProfile, setPublicProfile] = useState(true);

  const handleGhostModeToggle = (value: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setGhostMode(value);

    if (value) {
      Alert.alert(
        'Ghost Mode Activated',
        'Your handle is now hidden from searches and your activity is private.',
        [{ text: 'OK' }]
      );
    } else {
      Alert.alert(
        'Ghost Mode Deactivated',
        'Your handle is now visible in searches.',
        [{ text: 'OK' }]
      );
    }

    // TODO: Update Supabase with new ghost_mode value
  };

  const handleBiometricToggle = (value: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setBiometricEnabled(value);

    if (value) {
      // TODO: Implement biometric authentication setup
      Alert.alert(
        'Biometric Authentication',
        'Enable Face ID or Touch ID to secure your account.',
        [
          { text: 'Cancel', style: 'cancel', onPress: () => setBiometricEnabled(false) },
          { text: 'Enable', onPress: () => {} },
        ]
      );
    }

    // TODO: Update Supabase with new biometric_enabled value
  };

  const handlePingLevelChange = (level: PingLevel) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPingLevel(level);

    // TODO: Update Supabase with new ping_level value
  };

  const handle2FAToggle = (value: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (value) {
      Alert.alert(
        'Enable Two-Factor Authentication',
        'Add an extra layer of security to your account with 2FA.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Setup', onPress: () => setTwoFactorEnabled(true) },
        ]
      );
    } else {
      Alert.alert(
        'Disable Two-Factor Authentication',
        'Are you sure you want to disable 2FA?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Disable', style: 'destructive', onPress: () => setTwoFactorEnabled(false) },
        ]
      );
    }
  };

  const handlePublicProfileToggle = (value: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPublicProfile(value);

    // TODO: Update profile visibility in Supabase
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            safeBack();
          }}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Security & Privacy</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Ghost Mode Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>PRIVACY MODE</Text>

          <BlurView intensity={20} tint="dark" style={styles.ghostModeCard}>
            <View style={styles.ghostModeHeader}>
              <View style={styles.ghostModeIcon}>
                <Ionicons
                  name={ghostMode ? 'eye-off' : 'eye'}
                  size={32}
                  color={ghostMode ? Colors.warning : Colors.primary}
                />
              </View>
              <View style={styles.ghostModeInfo}>
                <Text style={styles.ghostModeTitle}>Ghost Mode</Text>
                <Text style={styles.ghostModeSubtitle}>
                  {ghostMode
                    ? 'You are hidden from searches'
                    : 'Your profile is visible'}
                </Text>
              </View>
              <Switch
                value={ghostMode}
                onValueChange={handleGhostModeToggle}
                trackColor={{ false: Colors.surface, true: Colors.primary + '60' }}
                thumbColor={ghostMode ? Colors.primary : Colors.textMuted}
                ios_backgroundColor={Colors.surface}
              />
            </View>

            <View style={styles.ghostModeDivider} />

            <View style={styles.ghostModeFeatures}>
              <View style={styles.ghostModeFeature}>
                <Ionicons
                  name="search-outline"
                  size={16}
                  color={ghostMode ? Colors.success : Colors.textMuted}
                />
                <Text style={styles.ghostModeFeatureText}>
                  Hidden from @Handle searches
                </Text>
              </View>
              <View style={styles.ghostModeFeature}>
                <Ionicons
                  name="location-outline"
                  size={16}
                  color={ghostMode ? Colors.success : Colors.textMuted}
                />
                <Text style={styles.ghostModeFeatureText}>
                  Private activity status
                </Text>
              </View>
              <View style={styles.ghostModeFeature}>
                <Ionicons
                  name="notifications-outline"
                  size={16}
                  color={ghostMode ? Colors.success : Colors.textMuted}
                />
                <Text style={styles.ghostModeFeatureText}>
                  Silent notifications
                </Text>
              </View>
            </View>
          </BlurView>
        </View>

        {/* Ping Protocols Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>PING PROTOCOLS</Text>
          <Text style={styles.sectionDescription}>
            Control who can send you high-priority notifications
          </Text>

          {PING_LEVELS.map((level) => (
            <TouchableOpacity
              key={level.id}
              style={styles.pingLevelCard}
              onPress={() => handlePingLevelChange(level.id)}
            >
              <BlurView intensity={20} tint="dark" style={styles.pingLevelCardInner}>
                <View
                  style={[
                    styles.pingLevelIcon,
                    pingLevel === level.id && styles.pingLevelIconSelected,
                  ]}
                >
                  <Ionicons
                    name={level.icon as any}
                    size={24}
                    color={pingLevel === level.id ? Colors.primary : Colors.textSecondary}
                  />
                </View>

                <View style={styles.pingLevelInfo}>
                  <Text style={styles.pingLevelName}>{level.name}</Text>
                  <Text style={styles.pingLevelDescription}>{level.description}</Text>
                </View>

                {pingLevel === level.id && (
                  <Ionicons name="checkmark-circle" size={24} color={Colors.primary} />
                )}
              </BlurView>
            </TouchableOpacity>
          ))}
        </View>

        {/* Security Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>AUTHENTICATION</Text>

          <BlurView intensity={20} tint="dark" style={styles.settingsCard}>
            {/* Biometric Authentication */}
            <View style={styles.settingRow}>
              <View style={styles.settingIcon}>
                <Ionicons name="finger-print" size={24} color={Colors.primary} />
              </View>
              <View style={styles.settingInfo}>
                <Text style={styles.settingName}>Biometric Login</Text>
                <Text style={styles.settingDescription}>
                  Use Face ID or Touch ID
                </Text>
              </View>
              <Switch
                value={biometricEnabled}
                onValueChange={handleBiometricToggle}
                trackColor={{ false: Colors.surface, true: Colors.primary + '60' }}
                thumbColor={biometricEnabled ? Colors.primary : Colors.textMuted}
                ios_backgroundColor={Colors.surface}
              />
            </View>

            <View style={styles.settingDivider} />

            {/* Two-Factor Authentication */}
            <View style={styles.settingRow}>
              <View style={styles.settingIcon}>
                <Ionicons name="shield-checkmark" size={24} color={Colors.primary} />
              </View>
              <View style={styles.settingInfo}>
                <Text style={styles.settingName}>Two-Factor Auth</Text>
                <Text style={styles.settingDescription}>
                  Extra security layer
                </Text>
              </View>
              <Switch
                value={twoFactorEnabled}
                onValueChange={handle2FAToggle}
                trackColor={{ false: Colors.surface, true: Colors.primary + '60' }}
                thumbColor={twoFactorEnabled ? Colors.primary : Colors.textMuted}
                ios_backgroundColor={Colors.surface}
              />
            </View>
          </BlurView>
        </View>

        {/* Profile Privacy */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>PROFILE SETTINGS</Text>

          <BlurView intensity={20} tint="dark" style={styles.settingsCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingIcon}>
                <Ionicons name="globe" size={24} color={Colors.primary} />
              </View>
              <View style={styles.settingInfo}>
                <Text style={styles.settingName}>Public Profile</Text>
                <Text style={styles.settingDescription}>
                  Allow others to view your profile
                </Text>
              </View>
              <Switch
                value={publicProfile}
                onValueChange={handlePublicProfileToggle}
                trackColor={{ false: Colors.surface, true: Colors.primary + '60' }}
                thumbColor={publicProfile ? Colors.primary : Colors.textMuted}
                ios_backgroundColor={Colors.surface}
              />
            </View>

            <View style={styles.settingDivider} />

            <TouchableOpacity
              style={styles.settingRowButton}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                Alert.alert('Blocked Users', 'Manage blocked users (coming soon)');
              }}
            >
              <View style={styles.settingIcon}>
                <Ionicons name="ban" size={24} color={Colors.error} />
              </View>
              <View style={styles.settingInfo}>
                <Text style={styles.settingName}>Blocked Users</Text>
                <Text style={styles.settingDescription}>
                  Manage blocked accounts
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
            </TouchableOpacity>
          </BlurView>
        </View>

        {/* Data & Privacy */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>DATA & PRIVACY</Text>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              Alert.alert('Privacy Policy', 'View privacy policy (coming soon)');
            }}
          >
            <BlurView intensity={20} tint="dark" style={styles.actionButtonInner}>
              <Ionicons name="document-text" size={20} color={Colors.primary} />
              <Text style={styles.actionButtonText}>Privacy Policy</Text>
              <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
            </BlurView>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              Alert.alert('Download Data', 'Download your data (coming soon)');
            }}
          >
            <BlurView intensity={20} tint="dark" style={styles.actionButtonInner}>
              <Ionicons name="download" size={20} color={Colors.primary} />
              <Text style={styles.actionButtonText}>Download My Data</Text>
              <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
            </BlurView>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.dangerButton]}
            onPress={() => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
              Alert.alert(
                'Delete Account',
                'This action cannot be undone. Are you sure?',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive' },
                ]
              );
            }}
          >
            <BlurView intensity={20} tint="dark" style={styles.actionButtonInner}>
              <Ionicons name="trash" size={20} color={Colors.error} />
              <Text style={[styles.actionButtonText, styles.dangerText]}>
                Delete Account
              </Text>
              <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
            </BlurView>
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
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  title: {
    ...Typography.h2,
    color: Colors.text,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: Spacing.xs,
  },
  sectionDescription: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  ghostModeCard: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  ghostModeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  ghostModeIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ghostModeInfo: {
    flex: 1,
  },
  ghostModeTitle: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 2,
  },
  ghostModeSubtitle: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
  },
  ghostModeDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.md,
  },
  ghostModeFeatures: {
    gap: Spacing.sm,
  },
  ghostModeFeature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  ghostModeFeatureText: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
  },
  pingLevelCard: {
    marginBottom: Spacing.md,
  },
  pingLevelCardInner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    gap: Spacing.md,
  },
  pingLevelIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pingLevelIconSelected: {
    backgroundColor: Colors.primary + '20',
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  pingLevelInfo: {
    flex: 1,
  },
  pingLevelName: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 2,
  },
  pingLevelDescription: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
  },
  settingsCard: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  settingRowButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  settingIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingInfo: {
    flex: 1,
  },
  settingName: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 2,
  },
  settingDescription: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
  },
  settingDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.md,
  },
  actionButton: {
    marginBottom: Spacing.md,
  },
  actionButtonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    gap: Spacing.md,
  },
  actionButtonText: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    flex: 1,
  },
  dangerButton: {
    marginTop: Spacing.lg,
  },
  dangerText: {
    color: Colors.error,
  },
});
