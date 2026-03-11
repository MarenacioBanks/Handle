import { useCallback, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { Database } from '@/lib/database.types';

export type SipCallRecord = Database['public']['Tables']['sip_call_records']['Row'];

type Status = 'idle' | 'loading' | 'loading_more' | 'error' | 'ready';

export type SipCallRecordsFilter = {
  direction?: 'inbound' | 'outbound';
  status?: 'initiating' | 'ringing' | 'active' | 'ended' | 'missed' | 'rejected' | 'failed';
};

export function useSipCallRecords(params: { pageSize?: number; filter?: SipCallRecordsFilter } = {}) {
  const pageSize = params.pageSize ?? 25;
  const filter = params.filter;

  const [items, setItems] = useState<SipCallRecord[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const canUseCloud = Boolean(isSupabaseConfigured && supabase);

  const fetchPage = useCallback(
    async (opts: { reset?: boolean } = {}) => {
      if (!canUseCloud) {
        setItems([]);
        setHasMore(false);
        setStatus('ready');
        return;
      }

      const client = supabase!;

      setError(null);
      setStatus(opts.reset ? 'loading' : 'loading_more');

      const from = opts.reset ? 0 : items.length;
      const to = from + pageSize - 1;

      const { data: auth } = await client.auth.getUser();
      const userId = auth.user?.id;
      if (!userId) {
        setItems([]);
        setHasMore(false);
        setStatus('ready');
        return;
      }

      let q = client
        .from('sip_call_records')
        .select('*')
        .eq('user_id', userId);

      if (filter?.direction) q = q.eq('direction', filter.direction);
      if (filter?.status) q = q.eq('status', filter.status);

      const { data, error: qErr } = await q
        .order('started_at', { ascending: false })
        .range(from, to);

      if (qErr) {
        setError(qErr.message);
        setStatus('error');
        return;
      }

      const rows = data ?? [];
      setItems((prev) => (opts.reset ? rows : [...prev, ...rows]));
      setHasMore(rows.length === pageSize);
      setStatus('ready');
    },
    [canUseCloud, filter?.direction, filter?.status, items.length, pageSize]
  );

  useEffect(() => {
    fetchPage({ reset: true }).catch((e) => {
      setError(e instanceof Error ? e.message : 'Failed to load calls');
      setStatus('error');
    });
    // Reset pagination when filter changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter?.direction, filter?.status]);

  const refresh = useCallback(() => fetchPage({ reset: true }), [fetchPage]);
  const loadMore = useCallback(() => {
    if (!hasMore) return;
    if (status === 'loading' || status === 'loading_more') return;
    return fetchPage({ reset: false });
  }, [fetchPage, hasMore, status]);

  return { items, status, error, hasMore, refresh, loadMore, isCloudEnabled: canUseCloud };
}
