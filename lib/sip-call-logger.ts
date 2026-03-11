import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export type SIPCallRecordStatus =
  | 'initiating'
  | 'ringing'
  | 'active'
  | 'ended'
  | 'missed'
  | 'rejected'
  | 'failed';

export type SIPCallRecordDirection = 'outbound' | 'inbound';
export type SIPCallRecordType = 'voice' | 'video';

export interface CreateSIPCallRecordInput {
  userId: string | null;
  direction: SIPCallRecordDirection;
  remoteUri: string;
  callType: SIPCallRecordType;
  status: SIPCallRecordStatus;
  startedAt?: string;
}

export interface UpdateSIPCallRecordInput {
  status?: SIPCallRecordStatus;
  connectedAt?: string | null;
  endedAt?: string | null;
  durationSeconds?: number | null;
  failureReason?: string | null;
  qualityMetrics?: unknown;
}

/**
 * Best-effort logger for SIP call records.
 *
 * - No-ops when Supabase isn’t configured.
 * - Never throws (production safety); logs to console instead.
 */
export const sipCallLogger = {
  async create(input: CreateSIPCallRecordInput): Promise<string | null> {
    try {
      if (!isSupabaseConfigured || !supabase) return null;
      if (!input.userId) return null;

      const { data, error } = await supabase
        .from('sip_call_records')
        .insert({
          user_id: input.userId,
          direction: input.direction,
          remote_uri: input.remoteUri,
          call_type: input.callType,
          status: input.status,
          started_at: input.startedAt ?? new Date().toISOString(),
        })
        .select('id')
        .single();

      if (error) throw error;
      return data?.id ?? null;
    } catch (err) {
      console.warn('[sipCallLogger] create failed', err);
      return null;
    }
  },

  async update(id: string | null, input: UpdateSIPCallRecordInput): Promise<void> {
    try {
      if (!id) return;
      if (!isSupabaseConfigured || !supabase) return;

      const patch: Record<string, unknown> = {};
      if (input.status) patch.status = input.status;
      if (input.connectedAt !== undefined) patch.connected_at = input.connectedAt;
      if (input.endedAt !== undefined) patch.ended_at = input.endedAt;
      if (input.durationSeconds !== undefined) patch.duration_seconds = input.durationSeconds;
      if (input.failureReason !== undefined) patch.failure_reason = input.failureReason;
      if (input.qualityMetrics !== undefined) patch.quality_metrics = input.qualityMetrics as any;

      if (Object.keys(patch).length === 0) return;

      const { error } = await supabase.from('sip_call_records').update(patch).eq('id', id);
      if (error) throw error;
    } catch (err) {
      console.warn('[sipCallLogger] update failed', err);
    }
  },
};
