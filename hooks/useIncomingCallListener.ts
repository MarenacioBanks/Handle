import { useEffect } from 'react';
import { router } from 'expo-router';
import { useUser } from '@/hooks/useUser';
import { webrtcService } from '@/lib/webrtc';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { CallSignal } from '@/lib/realtime';
import type { RealtimeChannel } from '@supabase/supabase-js';

/**
 * Mounted once at the app root. Listens for incoming calls regardless of
 * which screen is currently showing, and navigates to the incoming-call
 * screen when one arrives.
 *
 * Two parallel listeners provide redundancy:
 * 1. **Broadcast channel** (ephemeral, low-latency) via `webrtcService`
 * 2. **Postgres Realtime** subscription on the `calls` table for INSERT
 *    events where `callee_id` matches the current user — this catches
 *    calls even if the broadcast signal was missed (e.g. brief disconnect).
 */
export function useIncomingCallListener() {
  const { user } = useUser();

  useEffect(() => {
    if (!user?.id) return;

    let cancelled = false;
    let dbChannel: RealtimeChannel | null = null;

    // Track recent caller IDs so we don't navigate twice for the same call
    // (once from broadcast, once from DB subscription).
    const recentCallerIds = new Set<string>();

    const navigateToIncomingCall = (callerId: string, callType: 'voice' | 'video') => {
      if (cancelled) return;

      // Deduplicate: skip if we already navigated for this caller recently.
      if (recentCallerIds.has(callerId)) return;
      recentCallerIds.add(callerId);
      setTimeout(() => recentCallerIds.delete(callerId), 10_000);

      router.push({
        pathname: '/incoming-call',
        params: { callerId, callType },
      });
    };

    // 1. Broadcast listener (fast, ephemeral)
    webrtcService.listenForIncomingCalls(user.id, (signal: CallSignal) => {
      navigateToIncomingCall(signal.from_user_id, signal.call_type);
    });

    // 2. DB subscription (reliable, persisted)
    if (isSupabaseConfigured && supabase) {
      dbChannel = supabase
        .channel(`calls:incoming:${user.id}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'calls',
            filter: `callee_id=eq.${user.id}`,
          },
          (payload) => {
            const row = payload.new as {
              caller_id: string;
              call_type: string;
              status: string | null;
            };
            // Only notify for pending/ringing calls (not already ended).
            if (row.status === 'pending' || row.status === 'ringing') {
              navigateToIncomingCall(
                row.caller_id,
                (row.call_type as 'voice' | 'video') || 'voice'
              );
            }
          }
        )
        .subscribe();
    }

    return () => {
      cancelled = true;
      if (dbChannel && supabase) {
        supabase.removeChannel(dbChannel);
      }
    };
  }, [user?.id]);
}
