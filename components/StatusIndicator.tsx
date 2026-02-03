import { View, Text, StyleSheet, Animated } from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { useEffect, useRef } from 'react';

interface StatusIndicatorProps {
  status: 'active' | 'needs_reauth' | 'disconnected';
  label?: string;
  size?: 'small' | 'medium' | 'large';
  showLabel?: boolean;
}

export function StatusIndicator({
  status,
  label,
  size = 'medium',
  showLabel = true
}: StatusIndicatorProps) {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (status === 'active') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.3,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      ).start();
    }
  }, [status]);

  const sizeMap = {
    small: 8,
    medium: 12,
    large: 16,
  };

  const dotSize = sizeMap[size];

  const colorMap = {
    active: Colors.primary, // Cyan
    needs_reauth: Colors.warning, // Amber
    disconnected: Colors.textMuted,
  };

  const labelMap = {
    active: label || 'Active',
    needs_reauth: label || 'Re-auth Needed',
    disconnected: label || 'Disconnected',
  };

  const color = colorMap[status];

  return (
    <View style={styles.container}>
      <View style={[styles.dotContainer, { width: dotSize * 2, height: dotSize * 2 }]}>
        {status === 'active' && (
          <Animated.View
            style={[
              styles.pulse,
              {
                width: dotSize * 2,
                height: dotSize * 2,
                borderRadius: dotSize,
                backgroundColor: color,
                transform: [{ scale: pulseAnim }],
              },
            ]}
          />
        )}
        <View
          style={[
            styles.dot,
            {
              width: dotSize,
              height: dotSize,
              borderRadius: dotSize / 2,
              backgroundColor: color,
            },
          ]}
        />
      </View>
      {showLabel && (
        <Text style={[styles.label, { color }]}>{labelMap[status]}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  dotContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  dot: {
    zIndex: 2,
  },
  pulse: {
    position: 'absolute',
    opacity: 0.3,
    zIndex: 1,
  },
  label: {
    ...Typography.bodySmall,
    fontWeight: '600',
  },
});
