import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';

export interface IncomingCall {
  id: string;
  caller_id: string;
  call_type: 'voice' | 'video';
  created_at: string;
}

/**
 * Hook to listen for incoming calls
 */
export function useIncomingCalls(userId: string) {
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !userId) {
      return;
    }

    // Subscribe to incoming calls via Realtime
    const channel = supabase
      .channel(`incoming-calls:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'calls',
          filter: `callee_id=eq.${userId}`,
        },
        (payload) => {
          const call = payload.new as any;
          
          if (call.status === 'ringing') {
            // New incoming call
            const incomingCallData: IncomingCall = {
              id: call.id,
              caller_id: call.caller_id,
              call_type: call.call_type,
              created_at: call.started_at,
            };

            setIncomingCall(incomingCallData);

            // Trigger haptic feedback
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

            // Navigate to incoming call screen
            router.push({
              pathname: '/incoming-call',
              params: {
                callerId: call.caller_id,
                callType: call.call_type,
                callId: call.id,
              },
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'calls',
          filter: `callee_id=eq.${userId}`,
        },
        (payload) => {
          const call = payload.new as any;
          
          // Call was cancelled by caller
          if (call.status === 'ended' && incomingCall?.id === call.id) {
            setIncomingCall(null);
            // Navigate back if on incoming call screen
            if (router.canGoBack()) {
              router.back();
            }
          }
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [userId, incomingCall]);

  const clearIncomingCall = () => {
    setIncomingCall(null);
  };

  return { incomingCall, clearIncomingCall };
}
