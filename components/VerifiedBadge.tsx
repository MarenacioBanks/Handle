import { View, Text, StyleSheet, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { useEffect, useRef } from 'react';

interface VerifiedBadgeProps {
  size?: 'small' | 'medium' | 'large';
  showLabel?: boolean;
  animated?: boolean;
}

export function VerifiedBadge({
  size = 'medium',
  showLabel = false,
  animated = true
}: VerifiedBadgeProps) {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (animated) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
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
    }
  }, [animated, pulseAnim]);

  const sizeMap = {
    small: 16,
    medium: 24,
    large: 32,
  };

  const iconSize = sizeMap[size];

  if (showLabel) {
    return (
      <View style={styles.badgeWithLabel}>
        <Animated.View
          style={[
            styles.iconContainer,
            animated && { transform: [{ scale: pulseAnim }] },
          ]}
        >
          <Ionicons name="checkmark-circle" size={iconSize} color={Colors.primary} />
        </Animated.View>
        <Text style={styles.label}>VERIFIED</Text>
      </View>
    );
  }

  return (
    <Animated.View
      style={[
        styles.badge,
        animated && { transform: [{ scale: pulseAnim }] },
      ]}
    >
      <Ionicons name="checkmark-circle" size={iconSize} color={Colors.primary} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badge: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeWithLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary + '20',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    gap: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  label: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 1,
  },
});
