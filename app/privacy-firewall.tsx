import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Switch,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { safeBack } from '@/lib/routes';
import { useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import Slider from '@react-native-community/slider';

type PrivacyLevel = 'open' | 'filtered' | 'selective' | 'ghost';

interface PrivacySetting {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  category: 'routing' | 'identity' | 'data';
}

const PRIVACY_SETTINGS: PrivacySetting[] = [
  {
    id: 'anonymous_routing',
    title: 'Anonymous Routing',
    description: 'Mask personal email/number when replying to external services',
    enabled: true,
    icon: 'shield-checkmark',
    category: 'routing',
  },
  {
    id: 'hide_location',
    title: 'Hide Location',
    description: 'Prevent location data from being shared in communications',
    enabled: true,
    icon: 'location-outline',
    category: 'data',
  },
  {
    id: 'read_receipts',
    title: 'Read Receipts',
    description: 'Let others know when you\'ve read their messages',
    enabled: false,
    icon: 'checkmark-done',
    category: 'identity',
  },
  {
    id: 'typing_indicators',
    title: 'Typing Indicators',
    description: 'Show when you\'re typing a response',
    enabled: false,
    icon: 'ellipsis-horizontal',
    category: 'identity',
  },
  {
    id: 'online_status',
    title: 'Online Status',
    description: 'Display your availability to others',
    enabled: true,
    icon: 'radio-button-on',
    category: 'identity',
  },
  {
    id: 'contact_sync',
    title: 'Contact Sync',
    description: 'Sync contacts for easier discovery',
    enabled: false,
    icon: 'people',
    category: 'data',
  },
];

export default function PrivacyFirewall() {
  const insets = useSafeAreaInsets();
  const [privacyLevel, setPrivacyLevel] = useState<PrivacyLevel>('filtered');
  const [ghostMode, setGhostMode] = useState(false);
  const [pingFilter, setPingFilter] = useState(0.5); // 0-1 scale
  const [settings, setSettings] = useState(PRIVACY_SETTINGS);

  // Animation refs
  const ghostPulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0.5)).current;
  const shieldRotateAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Ghost mode pulsing animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(ghostPulseAnim, {
          toValue: 1.15,
          duration: 1500,
          useNativeDriver: true,
        }),
        Animated.timing(ghostPulseAnim, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0.5,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Shield rotation animation
    Animated.loop(
      Animated.timing(shieldRotateAnim, {
        toValue: 1,
        duration: 3000,
        useNativeDriver: true,
      })
    ).start();
  }, [ghostPulseAnim, glowAnim, shieldRotateAnim]);

  const getPrivacyLevelInfo = (level: PrivacyLevel) => {
    switch (level) {
      case 'open':
        return {
          label: 'Open',
          color: Colors.securityGreen,
          description: 'Maximum visibility, all communications allowed',
        };
      case 'filtered':
        return {
          label: 'Filtered',
          color: Colors.primary,
          description: 'Smart filtering, some communications blocked',
        };
      case 'selective':
        return {
          label: 'Selective',
          color: Colors.warningAmber,
          description: 'Only approved contacts can reach you',
        };
      case 'ghost':
        return {
          label: 'Ghost',
          color: Colors.ghostAmber,
          description: 'Maximum privacy, appear offline to everyone',
        };
    }
  };

  const getFilterLevelText = (value: number) => {
    if (value < 0.25) return 'Open';
    if (value < 0.5) return 'Low Filter';
    if (value < 0.75) return 'Medium Filter';
    return 'High Filter';
  };

  const toggleGhostMode = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const newGhostMode = !ghostMode;
    setGhostMode(newGhostMode);

    if (newGhostMode) {
      setPrivacyLevel('ghost');
      setPingFilter(1);
    } else {
      setPrivacyLevel('filtered');
      setPingFilter(0.5);
    }
  };

  const handlePrivacyLevelChange = (level: PrivacyLevel) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setPrivacyLevel(level);

    // Auto-adjust ping filter based on level
    switch (level) {
      case 'open':
        setPingFilter(0);
        setGhostMode(false);
        break;
      case 'filtered':
        setPingFilter(0.5);
        setGhostMode(false);
        break;
      case 'selective':
        setPingFilter(0.75);
        setGhostMode(false);
        break;
      case 'ghost':
        setPingFilter(1);
        setGhostMode(true);
        break;
    }
  };

  const toggleSetting = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSettings(
      settings.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s))
    );
  };

  const currentLevelInfo = getPrivacyLevelInfo(privacyLevel);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => safeBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Privacy Firewall</Text>
        <Animated.View
          style={{
            transform: [
              {
                rotate: shieldRotateAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', '360deg'],
                }),
              },
            ],
          }}
        >
          <Ionicons name="shield" size={24} color={Colors.securityGreen} />
        </Animated.View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Ghost Mode Toggle */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <TouchableOpacity
            style={[
              styles.ghostModeContainer,
              ghostMode && styles.ghostModeActive,
            ]}
            onPress={toggleGhostMode}
          >
            <View style={styles.ghostModeLeft}>
              <Animated.View
                style={[
                  styles.ghostIcon,
                  {
                    transform: [{ scale: ghostMode ? ghostPulseAnim : 1 }],
                    backgroundColor: ghostMode ? Colors.ghostAmber + '30' : Colors.surface,
                  },
                ]}
              >
                <Ionicons
                  name="eye-off"
                  size={28}
                  color={ghostMode ? Colors.ghostAmber : Colors.textMuted}
                />
              </Animated.View>
              <View style={styles.ghostModeText}>
                <Text style={[styles.ghostModeTitle, ghostMode && styles.ghostModeActiveText]}>
                  Ghost Mode
                </Text>
                <Text style={styles.ghostModeDesc}>
                  {ghostMode ? 'Active - You appear offline' : 'Appear completely offline'}
                </Text>
              </View>
            </View>
            <Animated.View
              style={[
                styles.ghostToggle,
                ghostMode && styles.ghostToggleActive,
                ghostMode && { opacity: glowAnim },
              ]}
            >
              <Animated.View
                style={[
                  styles.ghostToggleKnob,
                  {
                    transform: [{ translateX: ghostMode ? 26 : 2 }],
                    backgroundColor: ghostMode ? Colors.background : Colors.textMuted,
                  },
                ]}
              />
            </Animated.View>
          </TouchableOpacity>
        </BlurView>

        {/* Privacy Level Selector */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>PRIVACY LEVEL</Text>
            <View
              style={[
                styles.levelBadge,
                { backgroundColor: currentLevelInfo.color + '20' },
              ]}
            >
              <Text style={[styles.levelBadgeText, { color: currentLevelInfo.color }]}>
                {currentLevelInfo.label}
              </Text>
            </View>
          </View>

          <Text style={styles.levelDescription}>{currentLevelInfo.description}</Text>

          <View style={styles.levelsGrid}>
            {(['open', 'filtered', 'selective', 'ghost'] as PrivacyLevel[]).map((level) => {
              const info = getPrivacyLevelInfo(level);
              const isActive = privacyLevel === level;

              return (
                <TouchableOpacity
                  key={level}
                  style={[
                    styles.levelButton,
                    isActive && { borderColor: info.color, borderWidth: 2 },
                  ]}
                  onPress={() => handlePrivacyLevelChange(level)}
                >
                  <Animated.View
                    style={[
                      styles.levelGlow,
                      {
                        backgroundColor: info.color,
                        opacity: isActive ? glowAnim : 0,
                      },
                    ]}
                  />
                  <View style={[styles.levelIcon, { backgroundColor: info.color + '30' }]}>
                    <Ionicons
                      name={
                        level === 'open'
                          ? 'globe'
                          : level === 'filtered'
                          ? 'funnel'
                          : level === 'selective'
                          ? 'people'
                          : 'eye-off'
                      }
                      size={20}
                      color={info.color}
                    />
                  </View>
                  <Text style={[styles.levelLabel, isActive && { color: info.color }]}>
                    {info.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </BlurView>

        {/* Ping Filter Slider */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>PING FILTER</Text>
            <Text style={[styles.filterLevel, { color: currentLevelInfo.color }]}>
              {getFilterLevelText(pingFilter)}
            </Text>
          </View>

          <View style={styles.sliderContainer}>
            <View style={styles.sliderLabels}>
              <Text style={styles.sliderLabel}>Open</Text>
              <Text style={styles.sliderLabel}>Ghost</Text>
            </View>
            <Slider
              style={styles.slider}
              value={pingFilter}
              onValueChange={(value) => {
                setPingFilter(value);
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }}
              minimumValue={0}
              maximumValue={1}
              step={0.01}
              minimumTrackTintColor={currentLevelInfo.color}
              maximumTrackTintColor={Colors.surfaceLight}
              thumbTintColor={currentLevelInfo.color}
            />
          </View>

          <View style={styles.filterStats}>
            <View style={styles.filterStat}>
              <Text style={styles.filterStatValue}>{Math.round((1 - pingFilter) * 100)}%</Text>
              <Text style={styles.filterStatLabel}>Allowed</Text>
            </View>
            <View style={styles.filterDivider} />
            <View style={styles.filterStat}>
              <Text style={[styles.filterStatValue, { color: Colors.warningAmber }]}>
                {Math.round(pingFilter * 100)}%
              </Text>
              <Text style={styles.filterStatLabel}>Filtered</Text>
            </View>
          </View>
        </BlurView>

        {/* Anonymous Routing */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="shield-checkmark" size={16} color={Colors.securityGreen} />
              <Text style={styles.cardTitle}>ANONYMOUS ROUTING</Text>
            </View>
            <Switch
              value={settings.find((s) => s.id === 'anonymous_routing')?.enabled}
              onValueChange={() => toggleSetting('anonymous_routing')}
              trackColor={{ false: Colors.surfaceLight, true: Colors.securityGreen }}
              thumbColor={Colors.text}
            />
          </View>

          <Text style={styles.helperText}>
            When enabled, your personal contact details (email, phone) are masked when replying to
            external services. Recipients will see your @Handle instead.
          </Text>

          <View style={styles.exampleContainer}>
            <View style={styles.exampleRow}>
              <Ionicons name="close-circle" size={16} color={Colors.error} />
              <Text style={styles.exampleText}>your.email@domain.com</Text>
            </View>
            <Ionicons name="arrow-down" size={20} color={Colors.primary} />
            <View style={styles.exampleRow}>
              <Ionicons name="checkmark-circle" size={16} color={Colors.securityGreen} />
              <Text style={[styles.exampleText, { color: Colors.primary }]}>@YourHandle</Text>
            </View>
          </View>
        </BlurView>

        {/* Privacy Settings */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>PRIVACY SETTINGS</Text>
          </View>

          <View style={styles.settingsList}>
            {settings.map((setting) => (
              <View key={setting.id} style={styles.settingItem}>
                <View style={styles.settingLeft}>
                  <View
                    style={[
                      styles.settingIcon,
                      { backgroundColor: setting.enabled ? Colors.primary + '20' : Colors.surface },
                    ]}
                  >
                    <Ionicons
                      name={setting.icon}
                      size={20}
                      color={setting.enabled ? Colors.primary : Colors.textMuted}
                    />
                  </View>
                  <View style={styles.settingContent}>
                    <Text style={styles.settingTitle}>{setting.title}</Text>
                    <Text style={styles.settingDescription}>{setting.description}</Text>
                  </View>
                </View>
                <Switch
                  value={setting.enabled}
                  onValueChange={() => toggleSetting(setting.id)}
                  trackColor={{ false: Colors.surfaceLight, true: Colors.primary }}
                  thumbColor={Colors.text}
                />
              </View>
            ))}
          </View>
        </BlurView>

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
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...Typography.h2,
    color: Colors.text,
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
  cardTitle: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  ghostModeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  ghostModeActive: {
    borderColor: Colors.ghostAmber,
    borderWidth: 2,
    backgroundColor: Colors.ghostAmber + '10',
  },
  ghostModeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  ghostIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ghostModeText: {
    flex: 1,
    gap: 4,
  },
  ghostModeTitle: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  ghostModeActiveText: {
    color: Colors.ghostAmber,
  },
  ghostModeDesc: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
  },
  ghostToggle: {
    width: 52,
    height: 28,
    borderRadius: 14,
    padding: 2,
    backgroundColor: Colors.surfaceLight,
  },
  ghostToggleActive: {
    backgroundColor: Colors.ghostAmber,
  },
  ghostToggleKnob: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  levelBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  levelBadgeText: {
    ...Typography.caption,
    fontWeight: '700',
  },
  levelDescription: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
    lineHeight: 20,
  },
  levelsGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  levelButton: {
    flex: 1,
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.xs,
    position: 'relative',
  },
  levelGlow: {
    position: 'absolute',
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderRadius: BorderRadius.md,
  },
  levelIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  levelLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  filterLevel: {
    ...Typography.bodySmall,
    fontWeight: '700',
  },
  sliderContainer: {
    gap: Spacing.sm,
  },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sliderLabel: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  slider: {
    width: '100%',
    height: 40,
  },
  filterStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  filterStat: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  filterDivider: {
    width: 1,
    height: 40,
    backgroundColor: Colors.border,
  },
  filterStatValue: {
    ...Typography.h3,
    color: Colors.securityGreen,
  },
  filterStatLabel: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  helperText: {
    ...Typography.bodySmall,
    color: Colors.textMuted,
    lineHeight: 20,
    marginBottom: Spacing.md,
  },
  exampleContainer: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  exampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  exampleText: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
  },
  settingsList: {
    gap: Spacing.md,
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.md,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  settingIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingContent: {
    flex: 1,
    gap: 2,
  },
  settingTitle: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  settingDescription: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 16,
  },
});
