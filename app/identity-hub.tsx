import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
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
import { IdentityCard } from '@/components/IdentityCard';
import { VerifiedBadge } from '@/components/VerifiedBadge';
import { useUser } from '@/hooks/useUser';
import { useServiceConnections } from '@/hooks/useServiceConnections';

type AestheticStyle = 'glassmorphism' | 'neon-cyber' | 'minimalist-slate' | 'abstract-waves' | 'cosmic-gradient';

interface AestheticOption {
  id: AestheticStyle;
  name: string;
  description: string;
  icon: string;
  prompt: string;
}

const AESTHETIC_OPTIONS: AestheticOption[] = [
  {
    id: 'glassmorphism',
    name: 'Glassmorphism',
    description: 'Frosted glass effect with soft gradients',
    icon: 'layers',
    prompt: 'abstract glassmorphic background with frosted glass effect, soft cyan and blue gradients, transparent layers, modern minimalist design, 4k'
  },
  {
    id: 'neon-cyber',
    name: 'Neon Cyber',
    description: 'Electric neon lights and cyberpunk vibes',
    icon: 'flash',
    prompt: 'cyberpunk neon background, electric cyan and purple neon lights, futuristic city grid, dark atmospheric, high tech aesthetic, 4k'
  },
  {
    id: 'minimalist-slate',
    name: 'Minimalist Slate',
    description: 'Clean lines and professional gradients',
    icon: 'square',
    prompt: 'minimalist abstract background, clean geometric shapes, professional cyan and dark blue gradient, modern corporate design, 4k'
  },
  {
    id: 'abstract-waves',
    name: 'Abstract Waves',
    description: 'Flowing liquid waves and smooth curves',
    icon: 'water',
    prompt: 'abstract liquid waves background, smooth flowing curves, cyan and blue colors, dynamic fluid motion, elegant modern design, 4k'
  },
  {
    id: 'cosmic-gradient',
    name: 'Cosmic Gradient',
    description: 'Space-inspired nebula and starfield',
    icon: 'planet',
    prompt: 'cosmic space background, nebula clouds, starfield, cyan and blue space colors, ethereal atmosphere, deep space aesthetic, 4k'
  },
];

export default function IdentityHub() {
  const insets = useSafeAreaInsets();
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedAesthetic, setSelectedAesthetic] = useState<AestheticStyle | null>(null);
  const [qrBackgroundUrl] = useState<string | null>(null);

  const { user } = useUser();
  const { services } = useServiceConnections(user?.id ?? '');

  const generateBackground = async (aesthetic: AestheticOption) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSelectedAesthetic(aesthetic.id);
    setIsGenerating(true);

    try {
      // Use Replicate to generate the background
      // This will call the MCP Replicate tools
      Alert.alert(
        'Generating Background',
        `Creating your ${aesthetic.name} background. This may take a moment...`,
        [{ text: 'OK' }]
      );

      // TODO: Implement actual Replicate image generation here
      // For now, simulate the generation
      setTimeout(() => {
        setIsGenerating(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert(
          'Background Generated!',
          'Your identity card background has been updated.',
          [{ text: 'Great!' }]
        );
      }, 3000);
    } catch (error) {
      console.error('Error generating background:', error);
      setIsGenerating(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Generation Failed', 'Could not generate background. Please try again.');
    }
  };

  const handleShare = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert('Share Identity Card', 'Share functionality coming soon!');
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
        <Text style={styles.title}>Identity Hub</Text>
        <View style={styles.headerRight}>
          <VerifiedBadge size="small" />
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Identity Card */}
        <View style={styles.cardContainer}>
          <IdentityCard
            handle={user?.handle ?? '...'}
            fullName={user?.full_name ?? '...'}
            avatarUrl={(user as any)?.avatar_url ?? null}
            qrBackgroundUrl={qrBackgroundUrl}
            verified={user?.verified ?? false}
            onShare={handleShare}
          />
        </View>

        {/* Info Banner */}
        <BlurView intensity={20} tint="dark" style={styles.infoBanner}>
          <Ionicons name="information-circle" size={24} color={Colors.primary} />
          <View style={styles.infoContent}>
            <Text style={styles.infoTitle}>Your Digital Identity</Text>
            <Text style={styles.infoText}>
              This card represents your unique identity across all Handle services. Share your QR code to connect instantly.
            </Text>
          </View>
        </BlurView>

        {/* Aesthetic Generator */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>AI BACKGROUND GENERATOR</Text>
          <Text style={styles.sectionSubtitle}>
            Choose an aesthetic to generate a unique background for your identity card
          </Text>

          {isGenerating && (
            <View style={styles.generatingContainer}>
              <ActivityIndicator size="large" color={Colors.primary} />
              <Text style={styles.generatingText}>Generating your background...</Text>
            </View>
          )}

          <View style={styles.aestheticGrid}>
            {AESTHETIC_OPTIONS.map((option) => (
              <TouchableOpacity
                key={option.id}
                style={[
                  styles.aestheticCard,
                  selectedAesthetic === option.id && styles.aestheticCardSelected,
                ]}
                onPress={() => !isGenerating && generateBackground(option)}
                disabled={isGenerating}
              >
                <BlurView intensity={20} tint="dark" style={styles.aestheticCardInner}>
                  <View style={styles.aestheticIcon}>
                    <Ionicons
                      name={option.icon as any}
                      size={32}
                      color={selectedAesthetic === option.id ? Colors.primary : Colors.textSecondary}
                    />
                  </View>
                  <Text style={styles.aestheticName}>{option.name}</Text>
                  <Text style={styles.aestheticDescription}>{option.description}</Text>
                  {selectedAesthetic === option.id && (
                    <View style={styles.selectedBadge}>
                      <Ionicons name="checkmark-circle" size={20} color={Colors.primary} />
                    </View>
                  )}
                </BlurView>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Handle Management */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>HANDLE MANAGEMENT</Text>

          <BlurView intensity={20} tint="dark" style={styles.managementCard}>
            <View style={styles.managementRow}>
              <View style={styles.managementIcon}>
                <Ionicons name="at" size={24} color={Colors.primary} />
              </View>
              <View style={styles.managementContent}>
                <Text style={styles.managementLabel}>Current Handle</Text>
                <Text style={styles.managementValue}>@{user?.handle ?? '—'}</Text>
              </View>
              <VerifiedBadge size="small" />
            </View>

            <View style={styles.managementDivider} />

            <View style={styles.managementRow}>
              <View style={styles.managementIcon}>
                <Ionicons name="calendar" size={24} color={Colors.textSecondary} />
              </View>
              <View style={styles.managementContent}>
                <Text style={styles.managementLabel}>Claimed</Text>
                <Text style={styles.managementValue}>
                  {user?.created_at
                    ? new Date(user.created_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : '—'}
                </Text>
              </View>
            </View>

            <View style={styles.managementDivider} />

            <View style={styles.managementRow}>
              <View style={styles.managementIcon}>
                <Ionicons name="link" size={24} color={Colors.primary} />
              </View>
              <View style={styles.managementContent}>
                <Text style={styles.managementLabel}>Connected Services</Text>
                <Text style={styles.managementValue}>{services.length}</Text>
              </View>
            </View>

            <View style={styles.managementDivider} />

            <View style={styles.managementRow}>
              <View style={styles.managementIcon}>
                <Ionicons name="shield-checkmark" size={24} color={Colors.success} />
              </View>
              <View style={styles.managementContent}>
                <Text style={styles.managementLabel}>Security Level</Text>
                <Text style={styles.managementValue}>Maximum</Text>
              </View>
            </View>
          </BlurView>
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
  headerRight: {
    width: 40,
    alignItems: 'flex-end',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  cardContainer: {
    marginBottom: Spacing.xl,
  },
  infoBanner: {
    flexDirection: 'row',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
    overflow: 'hidden',
    marginBottom: Spacing.xl,
    gap: Spacing.md,
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 4,
  },
  infoText: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    lineHeight: 18,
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
  sectionSubtitle: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
  },
  generatingContainer: {
    alignItems: 'center',
    padding: Spacing.xl,
    marginBottom: Spacing.lg,
  },
  generatingText: {
    ...Typography.body,
    color: Colors.primary,
    marginTop: Spacing.md,
  },
  aestheticGrid: {
    gap: Spacing.md,
  },
  aestheticCard: {
    marginBottom: Spacing.md,
  },
  aestheticCardInner: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    position: 'relative',
  },
  aestheticCardSelected: {
    borderColor: Colors.primary,
  },
  aestheticIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  aestheticName: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 4,
  },
  aestheticDescription: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  selectedBadge: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
  },
  managementCard: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  managementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  managementIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  managementContent: {
    flex: 1,
  },
  managementLabel: {
    ...Typography.caption,
    color: Colors.textMuted,
    marginBottom: 2,
  },
  managementValue: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  managementDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.md,
  },
});
