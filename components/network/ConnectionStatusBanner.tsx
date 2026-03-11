import { View, Text, StyleSheet, Animated, TouchableOpacity } from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { getConfigStatus, ConfigStatus } from '@/lib/config';
import { NetworkPulseIndicator } from './NetworkPulseIndicator';

interface ConnectionStatusBannerProps {
  /** Show the expanded detail panel on first mount */
  initiallyExpanded?: boolean;
}

/**
 * Tactical HUD banner that displays system status when the cloud backend
 * is not yet configured. Renders nothing when all systems are operational.
 */
export function ConnectionStatusBanner({ initiallyExpanded = false }: ConnectionStatusBannerProps) {
  const [config] = useState<ConfigStatus>(getConfigStatus);
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const expandAnim = useRef(new Animated.Value(initiallyExpanded ? 1 : 0)).current;
  const isOperational = config.systemStatus === 'operational';

  useEffect(() => {
    if (isOperational) return;
    Animated.timing(slideAnim, {
      toValue: 1,
      duration: 500,
      delay: 200,
      useNativeDriver: true,
    }).start();
  }, [isOperational, slideAnim]);

  // Don't render if everything is operational
  if (isOperational) return null;

  const toggleExpand = () => {
    const next = !expanded;
    setExpanded(next);
    Animated.timing(expandAnim, {
      toValue: next ? 1 : 0,
      duration: 250,
      useNativeDriver: false,
    }).start();
  };

  const statusColor =
    config.systemStatus === 'degraded' ? Colors.warningAmber : Colors.error;

  const statusIcon: keyof typeof Ionicons.glyphMap =
    config.systemStatus === 'degraded' ? 'warning-outline' : 'cloud-offline-outline';

  const maxDetailHeight = expandAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 260],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: slideAnim,
          transform: [
            {
              translateY: slideAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [-30, 0],
              }),
            },
          ],
        },
      ]}
    >
      {/* Header Row */}
      <TouchableOpacity
        style={styles.header}
        onPress={toggleExpand}
        activeOpacity={0.7}
      >
        <View style={styles.headerLeft}>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Ionicons name={statusIcon} size={16} color={statusColor} />
          <Text style={[styles.headerText, { color: statusColor }]}>
            {config.statusLabel.toUpperCase()}
          </Text>
        </View>
        <View style={styles.headerRight}>
          <NetworkPulseIndicator size="small" />
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={Colors.textMuted}
          />
        </View>
      </TouchableOpacity>

      {/* Expandable Detail Panel */}
      <Animated.View style={[styles.detailPanel, { maxHeight: maxDetailHeight }]}>
        <View style={styles.detailContent}>
          {/* Divider */}
          <View style={styles.divider} />

          {/* System Status Grid */}
          <View style={styles.statusGrid}>
            <StatusRow
              label="Cloud Backend"
              connected={config.cloudConfigured}
            />
            <StatusRow
              label="AI Engine"
              connected={config.aiConfigured}
            />
          </View>

          {/* Missing Keys Section */}
          {config.missingKeys.length > 0 && (
            <View style={styles.keysSection}>
              <Text style={styles.keysSectionTitle}>REQUIRED CONFIG</Text>
              {config.missingKeys.map((key) => (
                <View key={key} style={styles.keyRow}>
                  <Ionicons name="key-outline" size={12} color={Colors.warningAmber} />
                  <Text style={styles.keyText}>{key}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Instruction */}
          <View style={styles.instruction}>
            <Ionicons name="information-circle-outline" size={14} color={Colors.primary} />
            <Text style={styles.instructionText}>
              Connect Supabase to activate live network features.
            </Text>
          </View>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

function StatusRow({ label, connected }: { label: string; connected: boolean }) {
  return (
    <View style={styles.statusRow}>
      <View style={styles.statusRowLeft}>
        <View
          style={[
            styles.statusRowDot,
            {
              backgroundColor: connected ? Colors.securityGreen : Colors.warningAmber,
            },
          ]}
        />
        <Text style={styles.statusRowLabel}>{label}</Text>
      </View>
      <Text
        style={[
          styles.statusRowValue,
          { color: connected ? Colors.securityGreen : Colors.warningAmber },
        ]}
      >
        {connected ? 'LINKED' : 'PENDING'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  headerText: {
    ...Typography.caption,
    fontWeight: '700',
    letterSpacing: 1,
    fontFamily: 'monospace',
  },
  detailPanel: {
    overflow: 'hidden',
  },
  detailContent: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginBottom: Spacing.sm,
  },
  statusGrid: {
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xs,
  },
  statusRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  statusRowDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusRowLabel: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
  },
  statusRowValue: {
    ...Typography.caption,
    fontWeight: '700',
    letterSpacing: 0.5,
    fontFamily: 'monospace',
  },
  keysSection: {
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.sm,
    padding: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  keysSectionTitle: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontWeight: '700',
    letterSpacing: 1,
    fontFamily: 'monospace',
    marginBottom: Spacing.xs,
  },
  keyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: 2,
  },
  keyText: {
    ...Typography.caption,
    color: Colors.warningAmber,
    fontFamily: 'monospace',
    fontSize: 11,
  },
  instruction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  instructionText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    flex: 1,
  },
});
