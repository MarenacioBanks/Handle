import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { logger } from '@/lib/logger';

export type CallStatus = 'pending' | 'ringing' | 'active' | 'ended' | 'missed';

export interface CallRecord {
  id: string;
  caller_id: string;
  callee_id: string;
  call_type: string;
  status: string | null;
  started_at: string | null;
  ended_at: string | null;
  duration: number | null;
  quality_metrics: unknown | null;
}

/**
 * Unified call record logger.
 *
 * Writes to the `calls` table which has Supabase Realtime enabled.  This
 * means the callee will receive a real-time INSERT notification when a call
 * row is created with their id as `callee_id`, providing a reliable
 * DB-backed incoming call signal in addition to the ephemeral Broadcast
 * channel.
 *
 * All methods are best-effort and never throw.
 */
export const callLogger = {
  /**
   * Create a new call record.  Returns the row id (UUID) or null on failure.
   *
   * Should be called by the **caller** when initiating a call.  The INSERT
   * triggers a Supabase Realtime event that the callee can subscribe to.
   */
  async create(opts: {
    callerId: string;
    calleeId: string;
    callType: 'voice' | 'video';
    status?: CallStatus;
  }): Promise<string | null> {
    try {
      if (!isSupabaseConfigured || !supabase) return null;
      if (!opts.callerId || !opts.calleeId) return null;

      const { data, error } = await supabase
        .from('calls')
        .insert({
          caller_id: opts.callerId,
          callee_id: opts.calleeId,
          call_type: opts.callType,
          status: opts.status ?? 'pending',
          started_at: new Date().toISOString(),
        })
        .select('id')
        .single();

      if (error) throw error;
      logger.info('[callLogger] Created call record:', data?.id);
      return data?.id ?? null;
    } catch (err) {
      console.warn('[callLogger] create failed:', err);
      return null;
    }
  },

  /**
   * Update an existing call record (status, ended_at, duration, etc.).
   */
  async update(
    callRecordId: string | null,
    patch: {
      status?: CallStatus;
      endedAt?: string;
      duration?: number;
      qualityMetrics?: unknown;
    }
  ): Promise<void> {
    try {
      if (!callRecordId) return;
      if (!isSupabaseConfigured || !supabase) return;

      const row: Record<string, unknown> = {};
      if (patch.status) row.status = patch.status;
      if (patch.endedAt) row.ended_at = patch.endedAt;
      if (patch.duration !== undefined) row.duration = patch.duration;
      if (patch.qualityMetrics !== undefined) row.quality_metrics = patch.qualityMetrics;

      if (Object.keys(row).length === 0) return;

      const { error } = await supabase
        .from('calls')
        .update(row)
        .eq('id', callRecordId);

      if (error) throw error;
      logger.info('[callLogger] Updated call record:', callRecordId, row);
    } catch (err) {
      console.warn('[callLogger] update failed:', err);
    }
  },

  /**
   * Fetch recent calls for the current user (both as caller and callee).
   */
  async fetchRecent(opts: {
    userId: string;
    limit?: number;
    offset?: number;
    filter?: {
      status?: CallStatus;
      direction?: 'inbound' | 'outbound';
    };
  }): Promise<{ data: CallRecord[]; error: string | null }> {
    try {
      if (!isSupabaseConfigured || !supabase) {
        return { data: [], error: null };
      }

      const limit = opts.limit ?? 25;
      const from = opts.offset ?? 0;
      const to = from + limit - 1;

      let q = supabase
        .from('calls')
        .select('*');

      // Direction filter: show calls where user is caller or callee
      if (opts.filter?.direction === 'outbound') {
        q = q.eq('caller_id', opts.userId);
      } else if (opts.filter?.direction === 'inbound') {
        q = q.eq('callee_id', opts.userId);
      } else {
        // All calls: use RLS (caller_id = auth.uid() OR callee_id = auth.uid())
        q = q.or(`caller_id.eq.${opts.userId},callee_id.eq.${opts.userId}`);
      }

      if (opts.filter?.status) {
        q = q.eq('status', opts.filter.status);
      }

      const { data, error } = await q
        .order('started_at', { ascending: false })
        .range(from, to);

      if (error) throw error;
      return { data: (data as CallRecord[]) ?? [], error: null };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load calls';
      console.warn('[callLogger] fetchRecent failed:', err);
      return { data: [], error: msg };
    }
  },
};
