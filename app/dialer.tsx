import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { HandleSearchBar } from '@/components/HandleSearchBar';
import { safeBack, toChatRoute, toVoiceCallRoute, toVideoCallRoute } from '@/lib/routes';
import { resolveHandle } from '@/lib/handle-resolver';

interface SelectedUser {
  id: string;
  handle: string;
  full_name: string;
  avatar_url: string | null;
  verified: boolean;
}

/** Resolved UC endpoints for the selected user */
interface ResolvedEndpoints {
  sipUri?: string;
  emailAlias?: string;
}

export default function DialerScreen() {
  const insets = useSafeAreaInsets();
  const { mode } = useLocalSearchParams<{ mode?: 'chat' | 'voice' | 'video' }>();

  const [selectedUser, setSelectedUser] = useState<SelectedUser | null>(null);
  const [resolvedEndpoints, setResolvedEndpoints] = useState<ResolvedEndpoints>({});
  const [isResolving, setIsResolving] = useState(false);

  const highlight = mode === 'voice' ? 'voice' : mode === 'video' ? 'video' : mode === 'chat' ? 'chat' : null;

  /** When a user is selected, resolve their full UC endpoints */
  const handleSelectUser = useCallback(async (user: SelectedUser | null) => {
    setSelectedUser(user);
    setResolvedEndpoints({});

    if (!user) return;

    setIsResolving(true);
    try {
      const resolved = await resolveHandle(user.handle);
      setResolvedEndpoints({
        sipUri: resolved.endpoints.sipUri,
        emailAlias: resolved.endpoints.emailAlias,
      });
    } catch (err) {
      console.warn('[Dialer] Could not resolve endpoints:', err);
    } finally {
      setIsResolving(false);
    }
  }, []);

  /** Call the selected Handle user (WebRTC/SIP transport is chosen downstream by id). */
  const handleVoiceCall = useCallback(() => {
    if (!selectedUser) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push(toVoiceCallRoute({ userId: selectedUser.id }));
  }, [selectedUser]);

  /** Video-call the selected Handle user. */
  const handleVideoCall = useCallback(() => {
    if (!selectedUser) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push(toVideoCallRoute({ userId: selectedUser.id }));
  }, [selectedUser]);

  /** Open email compose if alias is available */
  const handleEmail = useCallback(() => {
    if (!selectedUser || !resolvedEndpoints.emailAlias) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: '/email/[id]', params: { id: selectedUser.id, email: resolvedEndpoints.emailAlias } });
  }, [selectedUser, resolvedEndpoints]);

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => safeBack()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Dialer</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.body}>
        <Text style={styles.subtitle}>Search for a Handle to chat or call</Text>

        {/* Search bar finds existing users — not for creating a new handle */}
        <HandleSearchBar
          onSelectUser={handleSelectUser}
          placeholder="Search @handle..."
        />

        {/* Selected user card */}
        {selectedUser && (
          <View style={styles.selectedCard}>
            <View style={styles.selectedInfo}>
              <View style={styles.selectedAvatar}>
                <Text style={styles.selectedAvatarText}>
                  {selectedUser.handle[0]?.toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.selectedHandle}>@{selectedUser.handle}</Text>
                <Text style={styles.selectedName}>{selectedUser.full_name}</Text>
                {isResolving ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                    <ActivityIndicator size="small" color={Colors.primary} />
                    <Text style={styles.endpointLabel}>Resolving endpoints…</Text>
                  </View>
                ) : (
                  <View style={{ marginTop: 2 }}>
                    {resolvedEndpoints.sipUri && (
                      <Text style={styles.endpointLabel}>📞 {resolvedEndpoints.sipUri}</Text>
                    )}
                    {resolvedEndpoints.emailAlias && (
                      <Text style={styles.endpointLabel}>📧 {resolvedEndpoints.emailAlias}</Text>
                    )}
                  </View>
                )}
              </View>
            </View>
            <TouchableOpacity onPress={() => handleSelectUser(null)} style={styles.clearBtn}>
              <Ionicons name="close-circle" size={22} color={Colors.textMuted} />
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.actions}>
          <TouchableOpacity
            style={[
              styles.actionBtn,
              !selectedUser && styles.actionBtnDisabled,
              highlight === 'chat' && styles.actionBtnHighlighted,
            ]}
            disabled={!selectedUser}
            onPress={() =>
              selectedUser &&
              router.push(toChatRoute({ handle: selectedUser.handle, userId: selectedUser.id }))
            }
          >
            <Ionicons name="chatbubbles-outline" size={20} color={Colors.background} />
            <Text style={styles.actionText}>Chat</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionBtn,
              !selectedUser && styles.actionBtnDisabled,
              highlight === 'voice' && styles.actionBtnHighlighted,
            ]}
            disabled={!selectedUser}
            onPress={handleVoiceCall}
          >
            <Ionicons name="call-outline" size={20} color={Colors.background} />
            <Text style={styles.actionText}>Voice</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionBtn,
              !selectedUser && styles.actionBtnDisabled,
              highlight === 'video' && styles.actionBtnHighlighted,
            ]}
            disabled={!selectedUser}
            onPress={handleVideoCall}
          >
            <Ionicons name="videocam-outline" size={20} color={Colors.background} />
            <Text style={styles.actionText}>Video</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionBtn,
              (!selectedUser || !resolvedEndpoints.emailAlias) && styles.actionBtnDisabled,
            ]}
            disabled={!selectedUser || !resolvedEndpoints.emailAlias}
            onPress={handleEmail}
          >
            <Ionicons name="mail-outline" size={20} color={Colors.background} />
            <Text style={styles.actionText}>Email</Text>
          </TouchableOpacity>
        </View>
      </View>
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
  },
  backButton: {
    padding: Spacing.sm,
  },
  title: {
    ...Typography.h2,
    color: Colors.text,
  },
  body: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  subtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  selectedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.primary + '60',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginTop: Spacing.md,
  },
  selectedInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  selectedAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedAvatarText: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: '700',
  },
  selectedHandle: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  selectedName: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  clearBtn: {
    padding: Spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  actionBtnDisabled: {
    backgroundColor: Colors.surfaceLight,
  },
  actionBtnHighlighted: {
    borderWidth: 2,
    borderColor: Colors.text,
  },
  actionText: {
    ...Typography.body,
    color: Colors.background,
    fontWeight: '700',
  },
  endpointLabel: {
    fontSize: 11,
    color: Colors.textMuted,
    fontFamily: 'monospace',
  },
});
