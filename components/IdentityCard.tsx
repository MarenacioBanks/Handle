import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import QRCode from 'react-native-qrcode-svg';
import { VerifiedBadge } from './VerifiedBadge';
import { useEffect, useRef } from 'react';
import * as Haptics from 'expo-haptics';

interface IdentityCardProps {
  handle: string;
  fullName: string;
  avatarUrl?: string | null;
  qrBackgroundUrl?: string | null;
  verified?: boolean;
  onGenerateBackground?: () => void;
  onShare?: () => void;
}

export function IdentityCard({
  handle,
  fullName,
  avatarUrl,
  qrBackgroundUrl,
  verified = false,
  onGenerateBackground,
  onShare,
}: IdentityCardProps) {
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 2000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [shimmerAnim]);

  const shimmerTranslate = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-300, 300],
  });

  return (
    <View style={styles.container}>
      {/* Background Layer */}
      {qrBackgroundUrl ? (
        <Image source={{ uri: qrBackgroundUrl }} style={styles.background} />
      ) : (
        <View style={[styles.background, styles.defaultBackground]}>
          <Animated.View
            style={[
              styles.shimmer,
              {
                transform: [{ translateX: shimmerTranslate }],
              },
            ]}
          />
        </View>
      )}

      {/* Glassmorphism Overlay */}
      <BlurView intensity={30} tint="dark" style={styles.glassOverlay}>
        <View style={styles.content}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <Ionicons name="flash" size={24} color={Colors.primary} />
              <Text style={styles.logoText}>HANDLE</Text>
            </View>
            {verified && <VerifiedBadge size="small" />}
          </View>

          {/* Main Content */}
          <View style={styles.mainContent}>
            {/* Profile Section */}
            <View style={styles.profileSection}>
              <View style={styles.avatarContainer}>
                {avatarUrl ? (
                  <Image source={{ uri: avatarUrl }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarPlaceholder]}>
                    <Ionicons name="person" size={40} color={Colors.primary} />
                  </View>
                )}
                <View style={styles.avatarBorder} />
              </View>

              <View style={styles.profileInfo}>
                <Text style={styles.handle}>@{handle}</Text>
                <Text style={styles.fullName}>{fullName}</Text>
                <Text style={styles.subtitle}>Command Center Identity</Text>
              </View>
            </View>

            {/* QR Code Section */}
            <View style={styles.qrSection}>
              <View style={styles.qrContainer}>
                <QRCode
                  value={`handle://${handle}`}
                  size={120}
                  color={Colors.text}
                  backgroundColor="transparent"
                />
              </View>
              <Text style={styles.qrLabel}>Scan to Connect</Text>
            </View>
          </View>

          {/* Footer Actions */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onGenerateBackground?.();
              }}
            >
              <Ionicons name="color-palette" size={18} color={Colors.primary} />
              <Text style={styles.actionText}>Customize BG</Text>
            </TouchableOpacity>

            <View style={styles.divider} />

            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onShare?.();
              }}
            >
              <Ionicons name="share-outline" size={18} color={Colors.primary} />
              <Text style={styles.actionText}>Share Card</Text>
            </TouchableOpacity>
          </View>
        </View>
      </BlurView>

      {/* Border Glow */}
      <View style={styles.borderGlow} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    aspectRatio: 1.6,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    position: 'relative',
  },
  background: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  defaultBackground: {
    backgroundColor: Colors.surface,
    overflow: 'hidden',
  },
  shimmer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '50%',
    height: '100%',
    backgroundColor: Colors.primary,
    opacity: 0.1,
    transform: [{ skewX: '-20deg' }],
  },
  glassOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.glassBg,
  },
  content: {
    flex: 1,
    padding: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  logoText: {
    ...Typography.bodySmall,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 2,
  },
  mainContent: {
    flex: 1,
    justifyContent: 'space-between',
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    zIndex: 2,
  },
  avatarPlaceholder: {
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarBorder: {
    position: 'absolute',
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 2,
    borderColor: Colors.primary,
    top: -4,
    left: -4,
    zIndex: 1,
  },
  profileInfo: {
    flex: 1,
  },
  handle: {
    ...Typography.h2,
    color: Colors.primary,
    marginBottom: 2,
  },
  fullName: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 2,
  },
  subtitle: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  qrSection: {
    alignItems: 'center',
  },
  qrContainer: {
    padding: Spacing.md,
    backgroundColor: Colors.text,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
  },
  qrLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  actionText: {
    ...Typography.bodySmall,
    color: Colors.primary,
    fontWeight: '600',
  },
  divider: {
    width: 1,
    height: 24,
    backgroundColor: Colors.border,
  },
  borderGlow: {
    position: 'absolute',
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderRadius: BorderRadius.xl,
    borderWidth: 2,
    borderColor: Colors.primary + '40',
    zIndex: -1,
  },
});
