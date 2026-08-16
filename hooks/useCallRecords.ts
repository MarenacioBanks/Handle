import { useCallback, useEffect, useRef, useState } from 'react';
import { callLogger, CallRecord, CallStatus } from '@/lib/call-logger';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { handleRegistry } from '@/lib/handle-registry';
import type { RealtimeChannel } from '@supabase/supabase-js';

type Status = 'idle' | 'loading' | 'loading_more' | 'error' | 'ready';

export type CallRecordsFilter = {
  direction?: 'inbound' | 'outbound';
  status?: CallStatus;
};

/**
 * Hook to fetch and subscribe to call records from the `calls` table.
 *
 * Unlike `useSipCallRecords` (which only queries the SIP-specific table),
 * this hook shows ALL calls — WebRTC handle-to-handle calls, SIP calls,
 * and Agora calls — because they all write to the unified `calls` table.
 *
 * Subscribes to Realtime changes so new calls appear automatically.
 */
export function useCallRecords(params: { pageSize?: number; filter?: CallRecordsFilter } = {}) {
  const pageSize = params.pageSize ?? 25;
  const filter = params.filter;

  const [items, setItems] = useState<CallRecord[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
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

      const { data: auth } = await client.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) {
        setItems([]);
        setHasMore(false);
        setStatus('ready');
        return;
      }

      setUserId(uid);

      const from = opts.reset ? 0 : items.length;
      const { data, error: fetchError } = await callLogger.fetchRecent({
        userId: uid,
        limit: pageSize,
        offset: from,
        filter: filter ? {
          status: filter.status,
          direction: filter.direction,
        } : undefined,
      });

      if (fetchError) {
        setError(fetchError);
        setStatus('error');
        return;
      }

      setItems((prev) => (opts.reset ? data : [...prev, ...data]));
      setHasMore(data.length === pageSize);
      setStatus('ready');
    },
    [canUseCloud, filter?.direction, filter?.status, items.length, pageSize]
  );

  // Initial fetch + re-fetch when filter changes
  useEffect(() => {
    fetchPage({ reset: true }).catch((e) => {
      setError(e instanceof Error ? e.message : 'Failed to load calls');
      setStatus('error');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter?.direction, filter?.status]);

  // Subscribe to real-time changes on the calls table so new/updated calls
  // appear instantly without requiring a manual refresh.
  useEffect(() => {
    if (!canUseCloud || !supabase || !userId) return;

    const channel: RealtimeChannel = supabase
      .channel('calls:history')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'calls',
        },
        (payload) => {
          const row = payload.new as CallRecord;
          if (!row?.id) return;

          // Only include calls where we are caller or callee.
          if (row.caller_id !== userId && row.callee_id !== userId) return;

          if (payload.eventType === 'INSERT') {
            setItems((prev) => [row, ...prev]);
          } else if (payload.eventType === 'UPDATE') {
            setItems((prev) =>
              prev.map((item) => (item.id === row.id ? row : item))
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase!.removeChannel(channel);
    };
  }, [canUseCloud, userId]);

  // -----------------------------------------------------------------------
  // Handle resolution: map user IDs → @handle + display name
  // -----------------------------------------------------------------------
  type UserInfo = { id: string; handle: string; full_name: string; avatar_url: string | null };
  const [userMap, setUserMap] = useState<Map<string, UserInfo>>(new Map());
  const resolvedIdsRef = useRef(new Set<string>());

  useEffect(() => {
    // Collect all unique user IDs from current items that haven't been
    // resolved yet.
    const needed: string[] = [];
    for (const item of items) {
      if (item.caller_id && !resolvedIdsRef.current.has(item.caller_id)) needed.push(item.caller_id);
      if (item.callee_id && !resolvedIdsRef.current.has(item.callee_id)) needed.push(item.callee_id);
    }
    const unique = [...new Set(needed)];
    if (unique.length === 0) return;

    handleRegistry.getUsersByIds(unique).then((batch) => {
      if (batch.size === 0) return;
      // Mark as resolved even if not found (to avoid repeated lookups).
      for (const id of unique) resolvedIdsRef.current.add(id);

      setUserMap((prev) => {
        const next = new Map(prev);
        for (const [id, info] of batch) next.set(id, info);
        return next;
      });
    });
  }, [items]);

  const refresh = useCallback(() => fetchPage({ reset: true }), [fetchPage]);
  const loadMore = useCallback(() => {
    if (!hasMore) return;
    if (status === 'loading' || status === 'loading_more') return;
    return fetchPage({ reset: false });
  }, [fetchPage, hasMore, status]);

  return { items, userId, userMap, status, error, hasMore, refresh, loadMore, isCloudEnabled: canUseCloud };
}
