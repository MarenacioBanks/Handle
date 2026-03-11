/* eslint-disable react-hooks/exhaustive-deps */
import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';

interface AIThinkingIndicatorProps {
  visible: boolean;
  label?: string;
  variant?: 'pulse' | 'scan' | 'dots' | 'glow';
  size?: 'small' | 'medium' | 'large';
  style?: ViewStyle;
  showIcon?: boolean;
}

export function AIThinkingIndicator({
  visible,
  label = 'AI Processing...',
  variant = 'pulse',
  size = 'medium',
  style,
  showIcon = true,
}: AIThinkingIndicatorProps) {
  const pulseAnim = useRef(new Animated.Value(0.4)).current;
  const scanAnim = useRef(new Animated.Value(0)).current;
  const dotAnims = useRef([
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
  ]).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;

    // Pulse animation
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.4,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    // Scan line animation
    const scanAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, {
          toValue: 1,
          duration: 1500,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(scanAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );

    // Dots animation
    const dotsAnimation = Animated.loop(
      Animated.stagger(200, [
        Animated.sequence([
          Animated.timing(dotAnims[0], {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.timing(dotAnims[0], {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(dotAnims[1], {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.timing(dotAnims[1], {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(dotAnims[2], {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.timing(dotAnims[2], {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
        ]),
      ])
    );

    // Glow animation
    const glowAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(glowAnim, {
          toValue: 0,
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ])
    );

    // Rotate animation for icon
    const rotateAnimation = Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 2000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    pulseAnimation.start();
    scanAnimation.start();
    dotsAnimation.start();
    glowAnimation.start();
    rotateAnimation.start();

    return () => {
      pulseAnimation.stop();
      scanAnimation.stop();
      dotsAnimation.stop();
      glowAnimation.stop();
      rotateAnimation.stop();
    };
  }, [visible]);

  if (!visible) return null;

  const sizeConfig = {
    small: { container: 32, icon: 14, text: 10, dot: 4 },
    medium: { container: 48, icon: 18, text: 12, dot: 6 },
    large: { container: 64, icon: 24, text: 14, dot: 8 },
  };

  const config = sizeConfig[size];

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const glowColor = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [Colors.primary + '40', Colors.primary],
  });

  const renderIndicator = () => {
    switch (variant) {
      case 'pulse':
        return (
          <View style={styles.pulseContainer}>
            <Animated.View
              style={[
                styles.pulseOuter,
                {
                  width: config.container * 1.5,
                  height: config.container * 1.5,
                  borderRadius: config.container * 0.75,
                  opacity: pulseAnim,
                  transform: [
                    {
                      scale: pulseAnim.interpolate({
                        inputRange: [0.4, 1],
                        outputRange: [0.8, 1.2],
                      }),
                    },
                  ],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.pulseInner,
                {
                  width: config.container,
                  height: config.container,
                  borderRadius: config.container / 2,
                },
              ]}
            >
              {showIcon && (
                <Animated.View style={{ transform: [{ rotate: spin }] }}>
                  <Ionicons name="sparkles" size={config.icon} color={Colors.primary} />
                </Animated.View>
              )}
            </Animated.View>
          </View>
        );

      case 'scan':
        return (
          <View style={[styles.scanContainer, { height: config.container }]}>
            <Animated.View
              style={[
                styles.scanLine,
                {
                  transform: [
                    {
                      translateX: scanAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-50, 150],
                      }),
                    },
                  ],
                  opacity: scanAnim.interpolate({
                    inputRange: [0, 0.1, 0.9, 1],
                    outputRange: [0, 1, 1, 0],
                  }),
                },
              ]}
            />
            {showIcon && (
              <Ionicons name="sparkles" size={config.icon} color={Colors.primary} />
            )}
          </View>
        );

      case 'dots':
        return (
          <View style={styles.dotsContainer}>
            {dotAnims.map((anim, index) => (
              <Animated.View
                key={index}
                style={[
                  styles.dot,
                  {
                    width: config.dot,
                    height: config.dot,
                    borderRadius: config.dot / 2,
                    transform: [
                      {
                        scale: anim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [1, 1.5],
                        }),
                      },
                    ],
                    opacity: anim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.4, 1],
                    }),
                  },
                ]}
              />
            ))}
          </View>
        );

      case 'glow':
        return (
          <View style={styles.glowContainer}>
            <Animated.View
              style={[
                styles.glowCircle,
                {
                  width: config.container,
                  height: config.container,
                  borderRadius: config.container / 2,
                  borderColor: glowColor,
                  shadowColor: Colors.primary,
                  shadowOpacity: pulseAnim,
                  shadowRadius: pulseAnim.interpolate({
                    inputRange: [0.4, 1],
                    outputRange: [5, 15],
                  }),
                },
              ]}
            >
              {showIcon && (
                <Animated.View style={{ transform: [{ rotate: spin }] }}>
                  <Ionicons name="sparkles" size={config.icon} color={Colors.primary} />
                </Animated.View>
              )}
            </Animated.View>
          </View>
        );

      default:
        return null;
    }
  };

  return (
    <View style={[styles.container, style]}>
      {renderIndicator()}
      {label && (
        <Text style={[styles.label, { fontSize: config.text }]}>{label}</Text>
      )}
    </View>
  );
}

interface AIThinkingOverlayProps {
  visible: boolean;
  label?: string;
}

export function AIThinkingOverlay({ visible, label = 'AI Processing...' }: AIThinkingOverlayProps) {
  if (!visible) return null;

  return (
    <BlurView intensity={40} tint="dark" style={styles.overlay}>
      <View style={styles.overlayContent}>
        <AIThinkingIndicator visible={visible} variant="glow" size="large" showIcon />
        <Text style={styles.overlayLabel}>{label}</Text>
      </View>
    </BlurView>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    ...Typography.caption,
    color: Colors.primary,
    marginTop: Spacing.sm,
    fontWeight: '600',
  },
  pulseContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseOuter: {
    position: 'absolute',
    backgroundColor: Colors.primary + '30',
  },
  pulseInner: {
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanContainer: {
    width: 150,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.primary + '40',
  },
  scanLine: {
    position: 'absolute',
    width: 3,
    height: '100%',
    backgroundColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
  },
  dotsContainer: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  dot: {
    backgroundColor: Colors.primary,
  },
  glowContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowCircle: {
    backgroundColor: Colors.surface,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  overlayContent: {
    alignItems: 'center',
    padding: Spacing.xl,
    backgroundColor: Colors.glassBg,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
  },
  overlayLabel: {
    ...Typography.body,
    color: Colors.text,
    marginTop: Spacing.md,
    fontWeight: '600',
  },
});
