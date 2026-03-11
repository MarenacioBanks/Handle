import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  GestureResponderEvent,
} from 'react-native';
import { router } from 'expo-router';
import { toDialerRoute } from '@/lib/routes';
import { useMemo, useState } from 'react';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import {
  useSipCallRecords,
  SipCallRecord,
  SipCallRecordsFilter,
} from '@/hooks/useSipCallRecords';
import { Ionicons } from '@expo/vector-icons';

function formatWhen(iso: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString();
}

function formatDuration(seconds: number | null) {
  if (seconds == null) return '';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function CallRow({ item }: { item: SipCallRecord }) {
  const onQuickCall = (e: GestureResponderEvent) => {
    e.stopPropagation?.();
    router.push({
      pathname: '/voice-call/[id]',
      params: { id: item.remote_uri },
    });
  };
  const iconName = useMemo(() => {
    if (item.direction === 'inbound') return item.status === 'missed' ? 'call' : 'call-outline';
    return 'arrow-up-circle-outline';
  }, [item.direction, item.status]);

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={() =>
        router.push({
          pathname: '/call/[id]',
          params: { id: item.id },
        })
      }
      activeOpacity={0.8}
    >
      <View style={styles.rowIcon}>
        <Ionicons name={iconName as any} size={22} color={Colors.primary} />
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {item.remote_uri}
        </Text>
        <Text style={styles.rowMeta} numberOfLines={1}>
          {item.status} • {item.call_type} • {formatWhen(item.started_at)}
        </Text>
      </View>
      <Text style={styles.rowDuration}>{formatDuration(item.duration_seconds)}</Text>
      <TouchableOpacity
        style={styles.quickCallBtn}
        onPress={onQuickCall}
        accessibilityLabel="Call back"
      >
        <Ionicons name="call" size={18} color={Colors.primary} />
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

export default function CallsTab() {
  const [filterKey, setFilterKey] = useState<'all' | 'missed' | 'in' | 'out'>('all');

  const filter: SipCallRecordsFilter | undefined = useMemo(() => {
    switch (filterKey) {
      case 'missed':
        return { status: 'missed' };
      case 'in':
        return { direction: 'inbound' };
      case 'out':
        return { direction: 'outbound' };
      default:
        return undefined;
    }
  }, [filterKey]);

  const { items, status, error, hasMore, refresh, loadMore, isCloudEnabled } = useSipCallRecords({ pageSize: 25, filter });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Calls</Text>
        <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
          <TouchableOpacity onPress={() => router.push(toDialerRoute())} style={styles.headerBtn}>
            <Ionicons name="keypad" size={20} color={Colors.text} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => refresh()} style={styles.headerBtn}>
            <Ionicons name="refresh" size={20} color={Colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.filters}>
        <TouchableOpacity
          style={[styles.filterBtn, filterKey === 'all' && styles.filterBtnActive]}
          onPress={() => setFilterKey('all')}
        >
          <Text style={[styles.filterText, filterKey === 'all' && styles.filterTextActive]}>All</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterBtn, filterKey === 'missed' && styles.filterBtnActive]}
          onPress={() => setFilterKey('missed')}
        >
          <Text style={[styles.filterText, filterKey === 'missed' && styles.filterTextActive]}>Missed</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterBtn, filterKey === 'in' && styles.filterBtnActive]}
          onPress={() => setFilterKey('in')}
        >
          <Text style={[styles.filterText, filterKey === 'in' && styles.filterTextActive]}>In</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterBtn, filterKey === 'out' && styles.filterBtnActive]}
          onPress={() => setFilterKey('out')}
        >
          <Text style={[styles.filterText, filterKey === 'out' && styles.filterTextActive]}>Out</Text>
        </TouchableOpacity>
      </View>

      {!isCloudEnabled ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Cloud backend not configured</Text>
          <Text style={styles.emptyText}>Connect Supabase to see call history.</Text>
        </View>
      ) : error ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Failed to load calls</Text>
          <Text style={styles.emptyText}>{error}</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(it) => it.id}
          renderItem={({ item }) => <CallRow item={item} />}
          contentContainerStyle={items.length ? undefined : styles.emptyList}
          refreshControl={<RefreshControl refreshing={status === 'loading'} onRefresh={refresh} />}
          onEndReachedThreshold={0.3}
          onEndReached={() => {
            if (hasMore) loadMore();
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No calls yet</Text>
              <Text style={styles.emptyText}>Your SIP call history will appear here.</Text>
            </View>
          }
        />
      )}

      <View style={{ height: Spacing.lg }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    paddingTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { ...Typography.h1, color: Colors.text },
  headerBtn: {
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filters: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  filterBtn: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterText: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontWeight: '700',
  },
  filterTextActive: {
    color: Colors.background,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primary + '1A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  rowBody: { flex: 1 },
  rowTitle: { ...Typography.body, color: Colors.text, fontWeight: '700' },
  rowMeta: { ...Typography.caption, color: Colors.textMuted, marginTop: 2 },
  rowDuration: { ...Typography.bodySmall, color: Colors.textSecondary, marginLeft: Spacing.md },
  quickCallBtn: {
    marginLeft: Spacing.sm,
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyList: { flexGrow: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  emptyTitle: { ...Typography.h2, color: Colors.text, marginBottom: Spacing.sm },
  emptyText: { ...Typography.body, color: Colors.textMuted, textAlign: 'center' },
});
