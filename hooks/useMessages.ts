import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { Database } from '@/lib/database.types';
import { realtimeService } from '@/lib/realtime';
import * as Haptics from 'expo-haptics';

type Message = Database['public']['Tables']['messages']['Row'];

function isConversationMessage(message: Message, userId: string, otherUserId: string) {
  return (
    (message.sender_id === userId && message.receiver_id === otherUserId) ||
    (message.sender_id === otherUserId && message.receiver_id === userId)
  );
}

/** Stable conversation ID for typing channel (deterministic ordering). */
function conversationId(a: string, b: string): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

export function useMessages(userId: string, otherUserId: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [isOtherUserTyping, setIsOtherUserTyping] = useState(false);

  // Typing timeout ref — clear "typing" indicator after 3 s of no signal.
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client || !userId || !otherUserId) {
      setMessages([]);
      setIsLoading(false);
      return;
    }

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
        setError(null);
      } catch (err) {
        setError(err as Error);
        console.error('Error fetching messages:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchMessages();

    const channel = client
      .channel(`messages:${userId}:${otherUserId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          const next = payload.new as Message;
          if (!isConversationMessage(next, userId, otherUserId)) return;

          setMessages((prev) => {
            if (prev.some((msg) => msg.id === next.id)) return prev;
            return [...prev, next].sort(
              (a, b) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
            );
          });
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
          const updated = payload.new as Message;
          if (!isConversationMessage(updated, userId, otherUserId)) return;

          setMessages((prev) =>
            prev.map((msg) => (msg.id === updated.id ? updated : msg))
          );
        }
      )
      .subscribe();

    // --- Typing indicator subscription ---
    const convId = conversationId(userId, otherUserId);
    let typingChannel: Awaited<ReturnType<typeof realtimeService.subscribeToTyping>> = null;

    realtimeService.subscribeToTyping(convId, (typingUserId, isTyping) => {
      if (typingUserId === otherUserId) {
        setIsOtherUserTyping(isTyping);

        // Auto-clear after 3 seconds of no "stop" signal
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        if (isTyping) {
          typingTimeoutRef.current = setTimeout(() => {
            setIsOtherUserTyping(false);
          }, 3000);
        }
      }
    }).then((ch) => { typingChannel = ch; });

    return () => {
      channel.unsubscribe();
      typingChannel?.unsubscribe();
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [userId, otherUserId]);

  /** Notify the other user that we are typing (or stopped). Debounce at the call-site. */
  const sendTyping = useCallback(
    (isTyping: boolean) => {
      if (!userId || !otherUserId) return;
      const convId = conversationId(userId, otherUserId);
      realtimeService.sendTypingStatus(convId, isTyping).catch(() => undefined);
    },
    [userId, otherUserId],
  );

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

      if (content) {
        messageData.content = content;
      }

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

  return { messages, isLoading, error, sendMessage, markAsRead, isOtherUserTyping, sendTyping };
}
