import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { Database } from '@/lib/database.types';

type Message = Database['public']['Tables']['messages']['Row'];

type User = Database['public']['Tables']['users']['Row'];

export interface ChatThread {
  id: string;
  userId: string;
  handle: string;
  fullName: string;
  avatarUrl: string | null;
  lastMessage: string;
  timestamp: Date;
  unread: number;
}

export function useChatThreads(currentUserId: string) {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client || !currentUserId) {
      setThreads([]);
      setIsLoading(false);
      return;
    }

    const fetchThreads = async () => {
      try {
        const { data: messages, error: messagesError } = await client
          .from('messages')
          .select('*')
          .or(`sender_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`)
          .order('created_at', { ascending: false });

        if (messagesError) throw messagesError;

        const threadMap = new Map<string, { lastMessage: Message; unreadCount: number }>();

        messages?.forEach((msg) => {
          const partnerId = msg.sender_id === currentUserId ? msg.receiver_id : msg.sender_id;

          if (!threadMap.has(partnerId)) {
            threadMap.set(partnerId, {
              lastMessage: msg,
              unreadCount: msg.receiver_id === currentUserId && !msg.read_at ? 1 : 0,
            });
            return;
          }

          if (msg.receiver_id === currentUserId && !msg.read_at) {
            const existing = threadMap.get(partnerId)!;
            existing.unreadCount += 1;
          }
        });

        const partnerIds = Array.from(threadMap.keys());
        if (partnerIds.length === 0) {
          setThreads([]);
          setError(null);
          setIsLoading(false);
          return;
        }

        const { data: users, error: usersError } = await client.from('users').select('*').in('id', partnerIds);

        if (usersError) throw usersError;

        const userMap = new Map<string, User>((users || []).map((user) => [user.id, user]));

        const threadList: ChatThread[] = partnerIds
          .map((partnerId) => {
            const user = userMap.get(partnerId);
            const threadData = threadMap.get(partnerId);
            if (!user || !threadData) return null;

            return {
              id: user.id,
              userId: user.id,
              handle: user.handle,
              fullName: user.full_name,
              avatarUrl: user.avatar_url,
              lastMessage: threadData.lastMessage.content || '[Media]',
              timestamp: new Date(threadData.lastMessage.created_at || Date.now()),
              unread: threadData.unreadCount,
            };
          })
          .filter(Boolean) as ChatThread[];

        threadList.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

        setThreads(threadList);
        setError(null);
      } catch (err) {
        setError(err as Error);
        console.error('Error fetching chat threads:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchThreads();

    const channel = client
      .channel(`chat-threads:${currentUserId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          const next = (payload.new || payload.old) as Message | undefined;
          if (!next) return;
          if (next.sender_id !== currentUserId && next.receiver_id !== currentUserId) return;
          fetchThreads();
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [currentUserId]);

  return { threads, isLoading, error };
}
