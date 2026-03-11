import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { Colors, Spacing, Typography } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';

export type Persona = 'personal' | 'business';

interface PersonaToggleProps {
  activePersona: Persona;
  onToggle: (persona: Persona) => void;
}

export function PersonaToggle({ activePersona, onToggle }: PersonaToggleProps) {
  const slideAnim = useRef(new Animated.Value(activePersona === 'personal' ? 0 : 1)).current;
  const glowAnim = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    // Animate slide when persona changes
    Animated.spring(slideAnim, {
      toValue: activePersona === 'personal' ? 0 : 1,
      useNativeDriver: false,
      tension: 50,
      friction: 7,
    }).start();

    // Glow animation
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
  }, [activePersona, glowAnim, slideAnim]);

  const handleToggle = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const newPersona = activePersona === 'personal' ? 'business' : 'personal';
    onToggle(newPersona);
  };

  const slideInterpolation = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [2, 102], // Width of button - padding - knob width
  });

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.toggle} onPress={handleToggle} activeOpacity={0.8}>
        {/* Background gradient */}
        <LinearGradient
          colors={
            activePersona === 'personal'
              ? [Colors.personalBlue, Colors.primaryDark]
              : [Colors.businessGreen, Colors.securityGreen]
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.gradient}
        />

        {/* Glow effect */}
        <Animated.View
          style={[
            styles.glow,
            {
              backgroundColor:
                activePersona === 'personal' ? Colors.personalBlue : Colors.businessGreen,
              opacity: glowAnim,
            },
          ]}
        />

        {/* Labels */}
        <View style={styles.labels}>
          <View style={styles.label}>
            <Ionicons
              name="person"
              size={16}
              color={activePersona === 'personal' ? Colors.background : Colors.text + '80'}
            />
            <Text
              style={[
                styles.labelText,
                activePersona === 'personal' ? styles.labelTextActive : styles.labelTextInactive,
              ]}
            >
              Personal
            </Text>
          </View>
          <View style={styles.label}>
            <Ionicons
              name="briefcase"
              size={16}
              color={activePersona === 'business' ? Colors.background : Colors.text + '80'}
            />
            <Text
              style={[
                styles.labelText,
                activePersona === 'business' ? styles.labelTextActive : styles.labelTextInactive,
              ]}
            >
              Business
            </Text>
          </View>
        </View>

        {/* Sliding knob */}
        <Animated.View
          style={[
            styles.knob,
            {
              transform: [{ translateX: slideInterpolation }],
            },
          ]}
        >
          <View style={styles.knobInner}>
            <Ionicons
              name={activePersona === 'personal' ? 'person' : 'briefcase'}
              size={20}
              color={activePersona === 'personal' ? Colors.personalBlue : Colors.businessGreen}
            />
          </View>
        </Animated.View>
      </TouchableOpacity>

      {/* Status text */}
      <Text style={styles.statusText}>
        {activePersona === 'personal' ? 'Personal Mode' : 'Business Mode'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  toggle: {
    width: 200,
    height: 56,
    borderRadius: 28,
    position: 'relative',
    overflow: 'hidden',
  },
  gradient: {
    ...StyleSheet.absoluteFillObject,
  },
  glow: {
    position: 'absolute',
    top: -4,
    left: -4,
    right: -4,
    bottom: -4,
    borderRadius: 32,
  },
  labels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: '100%',
    paddingHorizontal: Spacing.md,
    zIndex: 1,
  },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
    justifyContent: 'center',
  },
  labelText: {
    ...Typography.bodySmall,
    fontWeight: '700',
  },
  labelTextActive: {
    color: Colors.background,
  },
  labelTextInactive: {
    color: Colors.text + '80',
  },
  knob: {
    position: 'absolute',
    top: 2,
    width: 96,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.surface,
    zIndex: 2,
  },
  knobInner: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  statusText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
});
