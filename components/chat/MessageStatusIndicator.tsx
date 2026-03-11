import { Text, StyleSheet, Animated } from 'react-native';
import { Colors, Typography } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { MessageStatus } from '@/lib/realtime';

interface MessageStatusIndicatorProps {
  status: MessageStatus;
  timestamp: Date;
}

export function MessageStatusIndicator({ status, timestamp }: MessageStatusIndicatorProps) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const checkAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Fade in animation
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();

    // Check animation for delivered/read
    if (status === 'delivered' || status === 'read') {
      Animated.spring(checkAnim, {
        toValue: 1,
        tension: 50,
        friction: 5,
        useNativeDriver: true,
      }).start();
    }
  }, [checkAnim, fadeAnim, status]);

  const getStatusIcon = (): keyof typeof Ionicons.glyphMap => {
    switch (status) {
      case 'sending':
        return 'time-outline';
      case 'sent':
        return 'checkmark';
      case 'delivered':
        return 'checkmark-done';
      case 'read':
        return 'checkmark-done';
    }
  };

  const getStatusColor = (): string => {
    switch (status) {
      case 'sending':
        return Colors.textMuted;
      case 'sent':
        return Colors.textSecondary;
      case 'delivered':
        return Colors.primary;
      case 'read':
        return Colors.success;
    }
  };

  const getStatusLabel = (): string => {
    switch (status) {
      case 'sending':
        return 'Sending...';
      case 'sent':
        return 'Sent';
      case 'delivered':
        return 'Delivered';
      case 'read':
        return 'Read';
    }
  };

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: fadeAnim,
          transform: [{ scale: checkAnim }],
        },
      ]}
    >
      <Ionicons name={getStatusIcon()} size={12} color={getStatusColor()} />
      <Text style={[styles.label, { color: getStatusColor() }]}>
        {getStatusLabel()}
      </Text>
      <Text style={styles.time}>
        {timestamp.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
        })}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  label: {
    ...Typography.caption,
    fontSize: 10,
    fontWeight: '600',
  },
  time: {
    ...Typography.caption,
    fontSize: 10,
    color: Colors.textMuted,
  },
});
