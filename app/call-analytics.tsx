import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useState, useEffect, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

// ── Types ──────────────────────────────────────────────────────────────────

interface CallStats {
  total: number;
  voice: number;
  video: number;
  missed: number;
  avgDurationSeconds: number;
  totalDurationSeconds: number;
  inbound: number;
  outbound: number;
}

interface QualityBucket {
  label: string;
  count: number;
  color: string;
}

interface TopContact {
  uri: string;
  count: number;
  lastCall: string | null;
  totalDuration: number;
}

interface DailyCount {
  date: string;
  count: number;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m < 60) return `${m}m ${s}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

// ── Mini bar chart ─────────────────────────────────────────────────────────

function BarChart({ data, max }: { data: DailyCount[]; max: number }) {
  const safeMax = max || 1;
  return (
    <View style={chartStyles.container}>
      {data.map((d, i) => (
        <View key={i} style={chartStyles.barCol}>
          <View style={chartStyles.barTrack}>
            <View
              style={[
                chartStyles.bar,
                { height: `${Math.max(4, (d.count / safeMax) * 100)}%` },
              ]}
            />
          </View>
          <Text style={chartStyles.label}>{d.date}</Text>
        </View>
      ))}
    </View>
  );
}

const chartStyles = StyleSheet.create({
  container: { flexDirection: 'row', height: 80, gap: 4, alignItems: 'flex-end' },
  barCol: { flex: 1, alignItems: 'center', gap: 4 },
  barTrack: { flex: 1, width: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', backgroundColor: Colors.primary, borderRadius: 3, minHeight: 4 },
  label: { ...Typography.caption, color: Colors.textMuted, fontSize: 9 },
});

// ── Main screen ────────────────────────────────────────────────────────────

export default function CallAnalyticsScreen() {
  const insets = useSafeAreaInsets();
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState<CallStats | null>(null);
  const [topContacts, setTopContacts] = useState<TopContact[]>([]);
  const [dailyCounts, setDailyCounts] = useState<DailyCount[]>([]);
  const [qualityBuckets, setQualityBuckets] = useState<QualityBucket[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState<7 | 30 | 90>(30);

  const loadAnalytics = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase not configured');
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);

    try {
      const since = new Date();
      since.setDate(since.getDate() - timeRange);
      const sinceISO = since.toISOString();

      const { data: records, error: dbErr } = await supabase
        .from('sip_call_records')
        .select('*')
        .gte('started_at', sinceISO)
        .order('started_at', { ascending: false });

      if (dbErr) throw dbErr;

      const rows = records ?? [];

      // ── Aggregate stats ──────────────────────────────────────────────────
      const total = rows.length;
      const voice = rows.filter((r) => r.call_type === 'voice').length;
      const video = rows.filter((r) => r.call_type === 'video').length;
      const missed = rows.filter((r) => r.status === 'missed').length;
      const inbound = rows.filter((r) => r.direction === 'inbound').length;
      const outbound = rows.filter((r) => r.direction === 'outbound').length;
      const durations = rows.filter((r) => r.duration_seconds != null).map((r) => r.duration_seconds as number);
      const totalDurationSeconds = durations.reduce((s, v) => s + v, 0);
      const avgDurationSeconds = durations.length ? Math.round(totalDurationSeconds / durations.length) : 0;

      setStats({ total, voice, video, missed, avgDurationSeconds, totalDurationSeconds, inbound, outbound });

      // ── Top contacts ─────────────────────────────────────────────────────
      const contactMap = new Map<string, { count: number; last: string | null; totalDuration: number }>();
      rows.forEach((r) => {
        const uri = r.remote_uri as string;
        const prev = contactMap.get(uri) ?? { count: 0, last: null, totalDuration: 0 };
        contactMap.set(uri, {
          count: prev.count + 1,
          last: prev.last ?? r.started_at,
          totalDuration: prev.totalDuration + (r.duration_seconds ?? 0),
        });
      });
      const contacts: TopContact[] = Array.from(contactMap.entries())
        .map(([uri, v]) => ({ uri, count: v.count, lastCall: v.last, totalDuration: v.totalDuration }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
      setTopContacts(contacts);

      // ── Daily counts (last 7 days shown in chart) ─────────────────────────
      const dailyMap = new Map<string, number>();
      const chartDays = Math.min(timeRange, 7);
      for (let i = chartDays - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = d.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' });
        dailyMap.set(key, 0);
      }
      rows.forEach((r) => {
        const d = new Date(r.started_at as string);
        const key = d.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' });
        if (dailyMap.has(key)) dailyMap.set(key, (dailyMap.get(key) ?? 0) + 1);
      });
      setDailyCounts(Array.from(dailyMap.entries()).map(([date, count]) => ({ date, count })));

      // ── Quality buckets (from quality_metrics JSONB) ──────────────────────
      let good = 0, fair = 0, poor = 0;
      rows.forEach((r) => {
        const m = r.quality_metrics as any;
        if (!m) return;
        const rtt = m.rtt ?? 0;
        const packetLoss = m.packetLoss ?? 0;
        if (rtt < 150 && packetLoss < 2) good++;
        else if (rtt < 400 && packetLoss < 8) fair++;
        else poor++;
      });
      setQualityBuckets([
        { label: 'Good', count: good, color: Colors.success },
        { label: 'Fair', count: fair, color: Colors.warning },
        { label: 'Poor', count: poor, color: Colors.error },
      ]);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load analytics');
    } finally {
      setIsLoading(false);
    }
  }, [timeRange]);

  useEffect(() => { loadAnalytics(); }, [loadAnalytics]);

  // ── Render ─────────────────────────────────────────────────────────────

  const maxDaily = Math.max(1, ...dailyCounts.map((d) => d.count));

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Call Analytics</Text>
        <TouchableOpacity onPress={loadAnalytics} style={styles.refreshBtn}>
          <Ionicons name="refresh" size={20} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Time range selector */}
      <View style={styles.rangeRow}>
        {([7, 30, 90] as const).map((r) => (
          <TouchableOpacity
            key={r}
            style={[styles.rangeBtn, timeRange === r && styles.rangeBtnActive]}
            onPress={() => setTimeRange(r)}
          >
            <Text style={[styles.rangeBtnText, timeRange === r && styles.rangeBtnTextActive]}>
              {r}d
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading analytics...</Text>
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={Colors.error} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={loadAnalytics}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={isLoading} onRefresh={loadAnalytics} />}
          showsVerticalScrollIndicator={false}
        >
          {/* Overview stats grid */}
          <View style={styles.statsGrid}>
            {[
              { icon: 'call', label: 'Total Calls', value: String(stats?.total ?? 0), color: Colors.primary },
              { icon: 'mic', label: 'Voice', value: String(stats?.voice ?? 0), color: Colors.primary },
              { icon: 'videocam', label: 'Video', value: String(stats?.video ?? 0), color: Colors.primary },
              { icon: 'call-outline', label: 'Missed', value: String(stats?.missed ?? 0), color: Colors.error },
              { icon: 'time', label: 'Avg Duration', value: formatDuration(stats?.avgDurationSeconds ?? 0), color: Colors.success },
              { icon: 'timer', label: 'Total Time', value: formatDuration(stats?.totalDurationSeconds ?? 0), color: Colors.warning },
            ].map((item) => (
              <BlurView key={item.label} intensity={20} tint="dark" style={styles.statCard}>
                <Ionicons name={item.icon as any} size={20} color={item.color} />
                <Text style={styles.statValue}>{item.value}</Text>
                <Text style={styles.statLabel}>{item.label}</Text>
              </BlurView>
            ))}
          </View>

          {/* Direction split */}
          <BlurView intensity={20} tint="dark" style={styles.card}>
            <Text style={styles.cardTitle}>Call Direction</Text>
            <View style={styles.directionRow}>
              <View style={styles.directionItem}>
                <Ionicons name="arrow-down-circle" size={28} color={Colors.success} />
                <Text style={styles.directionCount}>{stats?.inbound ?? 0}</Text>
                <Text style={styles.directionLabel}>Inbound</Text>
              </View>
              <View style={styles.directionDivider} />
              <View style={styles.directionItem}>
                <Ionicons name="arrow-up-circle" size={28} color={Colors.primary} />
                <Text style={styles.directionCount}>{stats?.outbound ?? 0}</Text>
                <Text style={styles.directionLabel}>Outbound</Text>
              </View>
            </View>
          </BlurView>

          {/* Daily activity chart */}
          <BlurView intensity={20} tint="dark" style={styles.card}>
            <Text style={styles.cardTitle}>Daily Activity</Text>
            <BarChart data={dailyCounts} max={maxDaily} />
          </BlurView>

          {/* Call quality */}
          <BlurView intensity={20} tint="dark" style={styles.card}>
            <Text style={styles.cardTitle}>Call Quality</Text>
            {qualityBuckets.every((b) => b.count === 0) ? (
              <Text style={styles.emptyText}>No quality data available (requires quality_metrics in call records)</Text>
            ) : (
              <View style={styles.qualityRow}>
                {qualityBuckets.map((b) => (
                  <View key={b.label} style={styles.qualityItem}>
                    <View style={[styles.qualityDot, { backgroundColor: b.color }]} />
                    <Text style={styles.qualityCount}>{b.count}</Text>
                    <Text style={styles.qualityLabel}>{b.label}</Text>
                  </View>
                ))}
              </View>
            )}
          </BlurView>

          {/* Top contacts */}
          <BlurView intensity={20} tint="dark" style={styles.card}>
            <Text style={styles.cardTitle}>Most Called</Text>
            {topContacts.length === 0 ? (
              <Text style={styles.emptyText}>No calls in this period</Text>
            ) : (
              <View style={styles.contactsList}>
                {topContacts.map((c, i) => (
                  <View key={c.uri} style={styles.contactRow}>
                    <View style={styles.contactRank}>
                      <Text style={styles.contactRankText}>{i + 1}</Text>
                    </View>
                    <View style={styles.contactInfo}>
                      <Text style={styles.contactUri} numberOfLines={1}>{c.uri}</Text>
                      <Text style={styles.contactMeta}>
                        {c.count} call{c.count !== 1 ? 's' : ''} · {formatDuration(c.totalDuration)} · Last {formatDate(c.lastCall)}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => router.push({ pathname: '/voice-call/[id]', params: { id: c.uri } })}
                    >
                      <Ionicons name="call" size={18} color={Colors.primary} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </BlurView>

          {/* Network diagnostics hint */}
          <BlurView intensity={20} tint="dark" style={[styles.card, styles.cardLast]}>
            <View style={styles.diagHeader}>
              <Ionicons name="wifi" size={18} color={Colors.primary} />
              <Text style={styles.cardTitle}>Network Diagnostics</Text>
            </View>
            <Text style={styles.diagText}>
              Quality metrics are recorded per-call when the WebRTC stats API is available.
              Metrics include round-trip time (RTT), packet loss, jitter, and bandwidth utilisation.
              Check individual call records for detailed per-call diagnostics.
            </Text>
            <TouchableOpacity
              style={styles.diagBtn}
              onPress={() => router.push('/(tabs)/calls')}
            >
              <Text style={styles.diagBtnText}>View Call Records</Text>
              <Ionicons name="chevron-forward" size={16} color={Colors.primary} />
            </TouchableOpacity>
          </BlurView>

          <View style={{ height: insets.bottom + Spacing.xl }} />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backBtn: { marginRight: Spacing.md },
  headerTitle: { ...Typography.h3, color: Colors.text, flex: 1 },
  refreshBtn: { padding: Spacing.xs },
  rangeRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  rangeBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  rangeBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  rangeBtnText: { ...Typography.bodySmall, color: Colors.textMuted, fontWeight: '600' },
  rangeBtnTextActive: { color: Colors.background },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  loadingText: { ...Typography.body, color: Colors.textSecondary },
  errorContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  errorText: { ...Typography.body, color: Colors.textMuted, textAlign: 'center' },
  retryBtn: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primary,
  },
  retryBtnText: { ...Typography.body, color: Colors.background, fontWeight: '600' },
  content: { padding: Spacing.lg, gap: Spacing.lg },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  statCard: {
    width: '31%',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    gap: Spacing.xs,
    overflow: 'hidden',
  },
  statValue: { ...Typography.h3, color: Colors.text },
  statLabel: { ...Typography.caption, color: Colors.textMuted, textAlign: 'center' },
  card: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    gap: Spacing.md,
  },
  cardLast: {},
  cardTitle: { ...Typography.body, color: Colors.text, fontWeight: '700' },
  directionRow: { flexDirection: 'row', alignItems: 'center' },
  directionItem: { flex: 1, alignItems: 'center', gap: Spacing.xs },
  directionCount: { ...Typography.h2, color: Colors.text },
  directionLabel: { ...Typography.caption, color: Colors.textMuted },
  directionDivider: { width: 1, height: 60, backgroundColor: Colors.border },
  qualityRow: { flexDirection: 'row', justifyContent: 'space-around' },
  qualityItem: { alignItems: 'center', gap: Spacing.xs },
  qualityDot: { width: 12, height: 12, borderRadius: 6 },
  qualityCount: { ...Typography.h3, color: Colors.text },
  qualityLabel: { ...Typography.caption, color: Colors.textMuted },
  contactsList: { gap: Spacing.sm },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  contactRank: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactRankText: { ...Typography.bodySmall, color: Colors.primary, fontWeight: '700' },
  contactInfo: { flex: 1 },
  contactUri: { ...Typography.bodySmall, color: Colors.text, fontWeight: '600' },
  contactMeta: { ...Typography.caption, color: Colors.textMuted, marginTop: 2 },
  diagHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  diagText: { ...Typography.bodySmall, color: Colors.textMuted, lineHeight: 20 },
  diagBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingTop: Spacing.xs,
  },
  diagBtnText: { ...Typography.bodySmall, color: Colors.primary, fontWeight: '600' },
  emptyText: { ...Typography.bodySmall, color: Colors.textMuted, fontStyle: 'italic' },
});
