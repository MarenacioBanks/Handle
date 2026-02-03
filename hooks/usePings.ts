import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Database } from '@/lib/database.types';
import * as Haptics from 'expo-haptics';

type Ping = Database['public']['Tables']['pings']['Row'] & {
  from_user?: Database['public']['Tables']['users']['Row'];
  to_user?: Database['public']['Tables']['users']['Row'];
};

export function usePings(userId: string) {
  const [pings, setPings] = useState<Ping[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    // Fetch initial pings
    const fetchPings = async () => {
      try {
        const { data, error } = await supabase
          .from('pings')
          .select(
            `
            *,
            from_user:from_user_id(id, handle, full_name, avatar_url),
            to_user:to_user_id(id, handle, full_name, avatar_url)
          `
          )
          .or(`from_user_id.eq.${userId},to_user_id.eq.${userId}`)
          .order('created_at', { ascending: false });

        if (error) throw error;
        setPings(data || []);
      } catch (err) {
        setError(err as Error);
        console.error('Error fetching pings:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchPings();

    // Subscribe to real-time updates
    const channel = supabase
      .channel('pings-changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'pings',
          filter: `or(from_user_id.eq.${userId},to_user_id.eq.${userId})`,
        },
        async (payload) => {
          // Fetch the full ping with user data
          const { data } = await supabase
            .from('pings')
            .select(
              `
              *,
              from_user:from_user_id(id, handle, full_name, avatar_url),
              to_user:to_user_id(id, handle, full_name, avatar_url)
            `
            )
            .eq('id', payload.new.id)
            .single();

          if (data) {
            setPings((prev) => [data, ...prev]);
            // Strong haptic for incoming ping
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'pings',
        },
        (payload) => {
          setPings((prev) =>
            prev.map((ping) => (ping.id === payload.new.id ? { ...ping, ...payload.new } : ping))
          );
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [userId]);

  const sendPing = async (toUserId: string, message: string) => {
    try {
      const { error } = await supabase.from('pings').insert({
        from_user_id: userId,
        to_user_id: toUserId,
        message,
      });

      if (error) throw error;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      console.error('Error sending ping:', err);
      throw err;
    }
  };

  const markAsRead = async (pingId: string) => {
    try {
      const { error } = await supabase
        .from('pings')
        .update({ read_at: new Date().toISOString() })
        .eq('id', pingId);

      if (error) throw error;
    } catch (err) {
      console.error('Error marking ping as read:', err);
    }
  };

  return { pings, isLoading, error, sendPing, markAsRead };
}
