import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { toChatRoute, safeBack } from '@/lib/routes';
import { useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';

// const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface HandleProfile {
  id: string;
  handle: string;
  name: string;
  bio: string;
  availability: 'available' | 'busy' | 'offline';
  verified: boolean;
  trustScore: number;
  services: string[];
  location?: string;
}

const MOCK_PROFILES: HandleProfile[] = [
  {
    id: '1',
    handle: '@SarahDesign',
    name: 'Sarah Chen',
    bio: 'Product Designer specializing in AI/ML interfaces. Open for consultations.',
    availability: 'available',
    verified: true,
    trustScore: 98,
    services: ['Design', 'Consulting', 'Mentorship'],
    location: 'San Francisco, CA',
  },
  {
    id: '2',
    handle: '@DevMike',
    name: 'Michael Torres',
    bio: 'Full-stack developer. Building the future of decentralized communication.',
    availability: 'busy',
    verified: true,
    trustScore: 95,
    services: ['Development', 'Code Review'],
    location: 'Austin, TX',
  },
  {
    id: '3',
    handle: '@AIResearch',
    name: 'Dr. Alex Kim',
    bio: 'AI Researcher at Stanford. Exploring privacy-first machine learning.',
    availability: 'offline',
    verified: true,
    trustScore: 99,
    services: ['Research', 'Speaking'],
    location: 'Palo Alto, CA',
  },
  {
    id: '4',
    handle: '@CreativeStudio',
    name: 'Emma Martinez',
    bio: 'Creative director & brand strategist. Making brands unforgettable.',
    availability: 'available',
    verified: false,
    trustScore: 87,
    services: ['Branding', 'Creative Direction'],
    location: 'New York, NY',
  },
];

export default function DiscoveryMatrix() {
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState('');
  const [profiles] = useState(MOCK_PROFILES);
  const [selectedProfile, setSelectedProfile] = useState<string | null>(null);
  const [filterAvailability, setFilterAvailability] = useState<'all' | 'available'>('all');

  // Animation refs
  const gridPulseAnim = useRef(new Animated.Value(0.3)).current;
  const scanLineAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    // Grid pulsing animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(gridPulseAnim, {
          toValue: 0.6,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(gridPulseAnim, {
          toValue: 0.3,
          duration: 2000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Scan line animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 3000,
          useNativeDriver: true,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 0,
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
  }, [glowAnim, gridPulseAnim, scanLineAnim]);

  const getAvailabilityColor = (availability: string) => {
    switch (availability) {
      case 'available':
        return Colors.securityGreen;
      case 'busy':
        return Colors.warningAmber;
      case 'offline':
        return Colors.textMuted;
      default:
        return Colors.textMuted;
    }
  };

  const getTrustColor = (score: number) => {
    if (score >= 95) return Colors.securityGreen;
    if (score >= 85) return Colors.primary;
    return Colors.warningAmber;
  };

  const handleProfilePress = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedProfile(selectedProfile === id ? null : id);
  };

  const handleConnect = (handle: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // Navigate to chat or connection flow
    router.push(toChatRoute({ handle }));
  };

  const filteredProfiles = profiles.filter((profile) => {
    const matchesSearch =
      profile.handle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      profile.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      profile.bio.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesAvailability =
      filterAvailability === 'all' || profile.availability === 'available';

    return matchesSearch && matchesAvailability;
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Grid background */}
      <Animated.View style={[styles.gridBackground, { opacity: gridPulseAnim }]}>
        {Array.from({ length: 20 }).map((_, i) => (
          <View key={`h-${i}`} style={[styles.gridLine, { top: i * 40 }]} />
        ))}
        {Array.from({ length: 10 }).map((_, i) => (
          <View
            key={`v-${i}`}
            style={[styles.gridLine, styles.gridLineVertical, { left: i * 40 }]}
          />
        ))}
      </Animated.View>

      {/* Scan line effect */}
      <Animated.View
        style={[
          styles.scanLine,
          {
            transform: [
              {
                translateY: scanLineAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-100, 900],
                }),
              },
            ],
            opacity: scanLineAnim.interpolate({
              inputRange: [0, 0.1, 0.9, 1],
              outputRange: [0, 0.5, 0.5, 0],
            }),
          },
        ]}
      />

      {/* Header */}
      <BlurView intensity={20} tint="dark" style={styles.header}>
        <TouchableOpacity onPress={() => safeBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Global Discovery</Text>
          <Text style={styles.subtitle}>Matrix</Text>
        </View>
        <TouchableOpacity
          onPress={() =>
            setFilterAvailability(filterAvailability === 'all' ? 'available' : 'all')
          }
          style={styles.filterButton}
        >
          <Ionicons
            name={filterAvailability === 'all' ? 'funnel-outline' : 'funnel'}
            size={24}
            color={Colors.primary}
          />
        </TouchableOpacity>
      </BlurView>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={20} color={Colors.primary} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search Handles worldwide..."
            placeholderTextColor={Colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color={Colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.searchStats}>
          <Animated.View style={[styles.searchDot, { opacity: glowAnim }]} />
          <Text style={styles.searchStatsText}>
            {filteredProfiles.length} Handles discovered
          </Text>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Zero-Knowledge Profiles */}
        <View style={styles.profilesGrid}>
          {filteredProfiles.map((profile) => {
            const isSelected = selectedProfile === profile.id;

            return (
              <TouchableOpacity
                key={profile.id}
                style={styles.profileCardWrapper}
                onPress={() => handleProfilePress(profile.id)}
              >
                <BlurView
                  intensity={15}
                  tint="dark"
                  style={[
                    styles.profileCard,
                    isSelected && styles.profileCardSelected,
                  ]}
                >
                  {/* Glow effect */}
                  <Animated.View
                    style={[
                      styles.cardGlow,
                      {
                        borderColor: getAvailabilityColor(profile.availability),
                        opacity: isSelected ? glowAnim : 0,
                      },
                    ]}
                  />

                  {/* Header */}
                  <View style={styles.profileHeader}>
                    <View style={styles.profileAvatar}>
                      <LinearGradient
                        colors={[Colors.primary, Colors.securityGreen]}
                        style={styles.avatarGradient}
                      >
                        <Text style={styles.avatarText}>
                          {profile.name.split(' ').map((n) => n[0]).join('')}
                        </Text>
                      </LinearGradient>
                      <Animated.View
                        style={[
                          styles.availabilityRing,
                          {
                            borderColor: getAvailabilityColor(profile.availability),
                            opacity: glowAnim,
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.availabilityDot,
                          { backgroundColor: getAvailabilityColor(profile.availability) },
                        ]}
                      />
                    </View>

                    {/* Trust Badge */}
                    <View
                      style={[
                        styles.trustBadge,
                        { backgroundColor: getTrustColor(profile.trustScore) + '20' },
                      ]}
                    >
                      {profile.verified && (
                        <Ionicons
                          name="shield-checkmark"
                          size={12}
                          color={Colors.securityGreen}
                        />
                      )}
                      <Text
                        style={[
                          styles.trustScore,
                          { color: getTrustColor(profile.trustScore) },
                        ]}
                      >
                        {profile.trustScore}
                      </Text>
                    </View>
                  </View>

                  {/* Profile Info */}
                  <View style={styles.profileInfo}>
                    <View style={styles.handleRow}>
                      <Text style={styles.handleText}>{profile.handle}</Text>
                      {profile.verified && (
                        <Animated.View style={{ transform: [{ scale: glowAnim }] }}>
                          <Ionicons name="checkmark-circle" size={16} color={Colors.securityGreen} />
                        </Animated.View>
                      )}
                    </View>
                    <Text style={styles.nameText}>{profile.name}</Text>
                    <Text style={styles.bioText} numberOfLines={2}>
                      {profile.bio}
                    </Text>

                    {profile.location && (
                      <View style={styles.locationRow}>
                        <Ionicons name="location" size={12} color={Colors.textMuted} />
                        <Text style={styles.locationText}>{profile.location}</Text>
                      </View>
                    )}
                  </View>

                  {/* Services */}
                  <View style={styles.servicesContainer}>
                    {profile.services.slice(0, 3).map((service, idx) => (
                      <View key={idx} style={styles.serviceTag}>
                        <Text style={styles.serviceText}>{service}</Text>
                      </View>
                    ))}
                  </View>

                  {/* Availability Status */}
                  <View style={styles.statusBar}>
                    <View
                      style={[
                        styles.statusIndicator,
                        { backgroundColor: getAvailabilityColor(profile.availability) },
                      ]}
                    />
                    <Text style={styles.statusText}>
                      {profile.availability.charAt(0).toUpperCase() + profile.availability.slice(1)}
                    </Text>
                  </View>

                  {/* Action Buttons */}
                  {isSelected && (
                    <Animated.View style={[styles.actionButtons, { opacity: glowAnim }]}>
                      <TouchableOpacity
                        style={[styles.actionButton, styles.actionButtonPrimary]}
                        onPress={() => handleConnect(profile.handle)}
                      >
                        <Ionicons name="paper-plane" size={18} color={Colors.background} />
                        <Text style={styles.actionButtonTextPrimary}>Connect</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.actionButton, styles.actionButtonSecondary]}
                        onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
                      >
                        <Ionicons name="eye" size={18} color={Colors.primary} />
                        <Text style={styles.actionButtonTextSecondary}>View</Text>
                      </TouchableOpacity>
                    </Animated.View>
                  )}
                </BlurView>
              </TouchableOpacity>
            );
          })}
        </View>

        {filteredProfiles.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="search" size={48} color={Colors.textMuted} />
            <Text style={styles.emptyText}>No Handles found</Text>
            <Text style={styles.emptySubtext}>Try adjusting your search or filters</Text>
          </View>
        )}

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
  gridBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 0,
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: Colors.primary,
    opacity: 0.1,
  },
  gridLineVertical: {
    top: 0,
    bottom: 0,
    left: 0,
    width: 1,
    height: undefined,
  },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 15,
    zIndex: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    zIndex: 20,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleContainer: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    ...Typography.h2,
    color: Colors.text,
    fontSize: 20,
    marginBottom: -4,
  },
  subtitle: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  filterButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    zIndex: 15,
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
  },
  searchIcon: {
    marginRight: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    height: 48,
    color: Colors.text,
    ...Typography.body,
  },
  searchStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  searchDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.securityGreen,
  },
  searchStatsText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  content: {
    flex: 1,
    zIndex: 5,
  },
  profilesGrid: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.lg,
  },
  profileCardWrapper: {
    marginBottom: Spacing.md,
  },
  profileCard: {
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    padding: Spacing.lg,
    position: 'relative',
  },
  profileCardSelected: {
    borderColor: Colors.primary,
    borderWidth: 2,
  },
  cardGlow: {
    position: 'absolute',
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
  },
  profileHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  profileAvatar: {
    position: 'relative',
  },
  avatarGradient: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    ...Typography.h3,
    color: Colors.background,
    fontWeight: '700',
  },
  availabilityRing: {
    position: 'absolute',
    top: -3,
    left: -3,
    right: -3,
    bottom: -3,
    borderRadius: 33,
    borderWidth: 2,
  },
  availabilityDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: Colors.background,
  },
  trustBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  trustScore: {
    ...Typography.caption,
    fontWeight: '700',
  },
  profileInfo: {
    marginBottom: Spacing.md,
    gap: 4,
  },
  handleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  handleText: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: '600',
  },
  nameText: {
    ...Typography.h3,
    color: Colors.text,
    fontSize: 18,
  },
  bioText: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: Spacing.xs,
  },
  locationText: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  servicesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  serviceTag: {
    backgroundColor: Colors.primary + '20',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
  },
  serviceText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '600',
  },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  actionButtonPrimary: {
    backgroundColor: Colors.primary,
  },
  actionButtonSecondary: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  actionButtonTextPrimary: {
    ...Typography.bodySmall,
    color: Colors.background,
    fontWeight: '600',
  },
  actionButtonTextSecondary: {
    ...Typography.bodySmall,
    color: Colors.primary,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxl * 2,
    gap: Spacing.md,
  },
  emptyText: {
    ...Typography.h3,
    color: Colors.textSecondary,
  },
  emptySubtext: {
    ...Typography.bodySmall,
    color: Colors.textMuted,
  },
});
