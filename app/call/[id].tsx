import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useEffect, useState } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import { safeBack } from '@/lib/routes';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';

type SipCallRecord = Database['public']['Tables']['sip_call_records']['Row'];

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'ready'; item: SipCallRecord };

function formatWhen(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString();
}

function formatDuration(seconds: number | null) {
  if (seconds == null) return '—';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function CallDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  const canUseCloud = Boolean(isSupabaseConfigured && supabase);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (!canUseCloud) {
        setState({ status: 'error', error: 'Cloud backend not configured' });
        return;
      }
      if (!id) {
        setState({ status: 'error', error: 'Missing call id' });
        return;
      }

      const client = supabase;
      if (!client) {
        setState({ status: 'error', error: 'Cloud backend not configured' });
        return;
      }

      const { data, error } = await client
        .from('sip_call_records')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        setState({ status: 'error', error: error.message });
        return;
      }
      if (!data) {
        setState({ status: 'error', error: 'Call not found' });
        return;
      }

      setState({ status: 'ready', item: data });
    };

    run().catch((e) => {
      if (!cancelled) {
        setState({ status: 'error', error: e instanceof Error ? e.message : 'Unknown error' });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [canUseCloud, id]);

  if (state.status === 'loading') {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator />
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.title}>Call details</Text>
        <Text style={styles.errorText}>{state.error}</Text>
        <TouchableOpacity style={styles.btnSecondary} onPress={() => safeBack()}>
          <Ionicons name="arrow-back" size={18} color={Colors.text} />
          <Text style={styles.btnSecondaryText}>Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const item = state.item;

  const callLabel = item.direction === 'inbound' ? 'Inbound call' : 'Outbound call';
  const canCallBack = Boolean(item.remote_uri);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => safeBack()} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={20} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Call details</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.card}>
        <Text style={styles.remote} numberOfLines={2}>
          {item.remote_uri}
        </Text>
        <Text style={styles.subtitle}>
          {callLabel}  {item.status}  {item.call_type}
        </Text>

        <View style={styles.divider} />

        <View style={styles.row}>
          <Text style={styles.key}>Started</Text>
          <Text style={styles.value}>{formatWhen(item.started_at)}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.key}>Connected</Text>
          <Text style={styles.value}>{formatWhen(item.connected_at)}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.key}>Ended</Text>
          <Text style={styles.value}>{formatWhen(item.ended_at)}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.key}>Duration</Text>
          <Text style={styles.value}>{formatDuration(item.duration_seconds)}</Text>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.btnPrimary, !canCallBack && styles.btnDisabled]}
            disabled={!canCallBack}
            onPress={() =>
              router.push({
                pathname: '/voice-call/[id]',
                params: { id: item.remote_uri },
              })
            }
          >
            <Ionicons name="call" size={18} color={Colors.background} />
            <Text style={styles.btnPrimaryText}>Call back</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  header: {
    paddingTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { ...Typography.h2, color: Colors.text },
  title: { ...Typography.h2, color: Colors.text, marginBottom: Spacing.sm },
  errorText: { ...Typography.body, color: Colors.error, textAlign: 'center', marginBottom: Spacing.lg },
  card: {
    margin: Spacing.lg,
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  remote: { ...Typography.h2, color: Colors.text },
  subtitle: { ...Typography.bodySmall, color: Colors.textMuted, marginTop: Spacing.xs },
  divider: { height: 1, backgroundColor: Colors.border, marginVertical: Spacing.lg },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.sm },
  key: { ...Typography.bodySmall, color: Colors.textMuted },
  value: { ...Typography.bodySmall, color: Colors.text, marginLeft: Spacing.md, flexShrink: 1, textAlign: 'right' },
  actions: { marginTop: Spacing.lg, flexDirection: 'row', gap: Spacing.sm },
  btnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    flex: 1,
  },
  btnPrimaryText: { ...Typography.body, color: Colors.background, fontWeight: '700' },
  btnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  btnSecondaryText: { ...Typography.body, color: Colors.text, fontWeight: '700' },
  btnDisabled: { opacity: 0.5 },
});
