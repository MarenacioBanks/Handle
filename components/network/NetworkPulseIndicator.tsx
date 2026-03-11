import { View, Text, StyleSheet, Animated } from 'react-native';
import { Colors, Spacing, Typography } from '@/constants/theme';
import { useNetworkStatus, NetworkQuality } from '@/lib/network-status';
import { useEffect, useRef } from 'react';
import { Ionicons } from '@expo/vector-icons';

interface NetworkPulseIndicatorProps {
  showLabel?: boolean;
  size?: 'small' | 'medium' | 'large';
}

export function NetworkPulseIndicator({ showLabel = false, size = 'small' }: NetworkPulseIndicatorProps) {
  const metrics = useNetworkStatus();
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0.3)).current;

  const isUnconfigured = metrics.quality === 'unconfigured';

  useEffect(() => {
    // When unconfigured, show a static amber glow — no rhythmic pulse
    if (isUnconfigured) {
      pulseAnim.setValue(1);
      Animated.timing(glowAnim, {
        toValue: 0.6,
        duration: 600,
        useNativeDriver: true,
      }).start();
      return;
    }

    // Create different animation patterns based on network quality
    const createPulseAnimation = () => {
      const duration = getPulseDuration(metrics.quality);
      const pattern = getPulsePattern(metrics.quality);

      return Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: pattern.scale,
            duration: duration,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: duration,
            useNativeDriver: true,
          }),
        ])
      );
    };

    const createGlowAnimation = () => {
      const duration = getPulseDuration(metrics.quality);

      return Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, {
            toValue: 1,
            duration: duration,
            useNativeDriver: true,
          }),
          Animated.timing(glowAnim, {
            toValue: 0.3,
            duration: duration,
            useNativeDriver: true,
          }),
        ])
      );
    };

    const pulseAnimation = createPulseAnimation();
    const glowAnimation = createGlowAnimation();

    pulseAnimation.start();
    glowAnimation.start();

    return () => {
      pulseAnimation.stop();
      glowAnimation.stop();
    };
  }, [glowAnim, metrics.quality, isUnconfigured, pulseAnim]);

  const getPulseDuration = (quality: NetworkQuality): number => {
    switch (quality) {
      case 'excellent':
        return 800;
      case 'good':
        return 1000;
      case 'fair':
        return 1200;
      case 'poor':
        return 1500;
      case 'offline':
        return 2000;
      case 'unconfigured':
        return 2000;
    }
  };

  const getPulsePattern = (quality: NetworkQuality) => {
    switch (quality) {
      case 'excellent':
        return { scale: 1.1, irregular: false };
      case 'good':
        return { scale: 1.15, irregular: false };
      case 'fair':
        return { scale: 1.2, irregular: true };
      case 'poor':
        return { scale: 1.3, irregular: true };
      case 'offline':
        return { scale: 1.05, irregular: true };
      case 'unconfigured':
        return { scale: 1.0, irregular: false };
    }
  };

  const getStatusColor = (quality: NetworkQuality): string => {
    switch (quality) {
      case 'excellent':
        return Colors.success;
      case 'good':
        return Colors.primary;
      case 'fair':
        return Colors.warning;
      case 'poor':
        return Colors.error;
      case 'offline':
        return Colors.textMuted;
      case 'unconfigured':
        return Colors.warningAmber;
    }
  };

  const getStatusIcon = (quality: NetworkQuality): keyof typeof Ionicons.glyphMap => {
    switch (quality) {
      case 'excellent':
        return 'cellular';
      case 'good':
        return 'cellular';
      case 'fair':
        return 'cellular-outline';
      case 'poor':
        return 'warning';
      case 'offline':
        return 'cloud-offline';
      case 'unconfigured':
        return 'link-outline';
    }
  };

  const getStatusLabel = (quality: NetworkQuality): string => {
    switch (quality) {
      case 'excellent':
        return 'Secure Link';
      case 'good':
        return 'Connected';
      case 'fair':
        return 'Weak Signal';
      case 'poor':
        return 'Poor Signal';
      case 'offline':
        return 'Offline';
      case 'unconfigured':
        return 'Config Required';
    }
  };

  const dotSize = size === 'small' ? 8 : size === 'medium' ? 10 : 12;
  const color = getStatusColor(metrics.quality);

  return (
    <View style={styles.container}>
      <View style={styles.indicator}>
        {/* Outer glow */}
        <Animated.View
          style={[
            styles.glow,
            {
              width: dotSize * 3,
              height: dotSize * 3,
              borderRadius: (dotSize * 3) / 2,
              backgroundColor: color,
              opacity: isUnconfigured
                ? 0.25
                : glowAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.1, 0.3],
                  }),
            },
          ]}
        />

        {/* Pulse ring — hidden when unconfigured (static state) */}
        {!isUnconfigured && (
          <Animated.View
            style={[
              styles.pulse,
              {
                width: dotSize * 2,
                height: dotSize * 2,
                borderRadius: dotSize,
                borderColor: color,
                transform: [{ scale: pulseAnim }],
                opacity: pulseAnim.interpolate({
                  inputRange: [1, 1.5],
                  outputRange: [0.5, 0],
                }),
              },
            ]}
          />
        )}

        {/* Core dot */}
        <View
          style={[
            styles.dot,
            {
              width: dotSize,
              height: dotSize,
              borderRadius: dotSize / 2,
              backgroundColor: color,
              shadowColor: color,
            },
          ]}
        />

        {/* Icon overlay for poor/offline/unconfigured */}
        {(metrics.quality === 'poor' || metrics.quality === 'offline' || metrics.quality === 'unconfigured') && (
          <View style={styles.iconOverlay}>
            <Ionicons name={getStatusIcon(metrics.quality)} size={dotSize - 2} color={color} />
          </View>
        )}
      </View>

      {showLabel && (
        <View style={styles.labelContainer}>
          <Text style={[styles.label, { color }]}>{getStatusLabel(metrics.quality)}</Text>
          {metrics.latency > 0 && !isUnconfigured && (
            <Text style={styles.latencyText}>{metrics.latency}ms</Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  indicator: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  glow: {
    position: 'absolute',
  },
  pulse: {
    position: 'absolute',
    borderWidth: 1,
  },
  dot: {
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
    elevation: 4,
  },
  iconOverlay: {
    position: 'absolute',
  },
  labelContainer: {
    gap: 2,
  },
  label: {
    ...Typography.caption,
    fontWeight: '600',
  },
  latencyText: {
    ...Typography.caption,
    fontSize: 9,
    color: Colors.textMuted,
  },
});
