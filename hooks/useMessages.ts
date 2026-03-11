import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { Database } from '@/lib/database.types';
import * as Haptics from 'expo-haptics';

type Message = Database['public']['Tables']['messages']['Row'];

export function useMessages(userId: string, otherUserId: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client || !userId || !otherUserId) {
      setMessages([]);
      setIsLoading(false);
      return;
    }

    // Fetch initial messages
    const fetchMessages = async () => {
      try {
        const { data, error } = await client
          .from('messages')
          .select('*')
          .or(
            `and(sender_id.eq.${userId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${userId})`
          )
          .order('created_at', { ascending: true });

        if (error) throw error;
        setMessages(data || []);
      } catch (err) {
        setError(err as Error);
        console.error('Error fetching messages:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchMessages();

    // Subscribe to real-time updates
    const channel = client
      .channel('messages-changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `or(and(sender_id.eq.${userId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${userId}))`,
        },
        (payload) => {
          setMessages((prev) => [...prev, payload.new as Message]);
          // Haptic feedback for new message
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          setMessages((prev) =>
            prev.map((msg) => (msg.id === payload.new.id ? (payload.new as Message) : msg))
          );
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [userId, otherUserId]);

  const sendMessage = async (
    content: string,
    mediaUrl?: string,
    mediaType?: 'image' | 'voice' | 'video' | 'file',
    mediaSize?: number,
    mediaMimeType?: string,
    mediaDuration?: number
  ) => {
    const client = supabase;
    if (!client) throw new Error('Cloud backend not configured');
    try {
      const messageData: any = {
        sender_id: userId,
        receiver_id: otherUserId,
      };

      // Add content if provided
      if (content) {
        messageData.content = content;
      }

      // Add media fields if provided
      if (mediaUrl) {
        messageData.media_url = mediaUrl;
        messageData.media_type = mediaType;
        messageData.media_size = mediaSize;
        messageData.media_mime_type = mediaMimeType;
        if (mediaDuration) {
          messageData.media_duration = mediaDuration;
        }
      }

      const { error } = await client.from('messages').insert(messageData);

      if (error) throw error;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (err) {
      console.error('Error sending message:', err);
      throw err;
    }
  };

  const markAsRead = async (messageId: string) => {
    const client = supabase;
    if (!client) return;
    try {
      const { error } = await client
        .from('messages')
        .update({ read_at: new Date().toISOString() })
        .eq('id', messageId);

      if (error) throw error;
    } catch (err) {
      console.error('Error marking message as read:', err);
    }
  };

  return { messages, isLoading, error, sendMessage, markAsRead };
}
