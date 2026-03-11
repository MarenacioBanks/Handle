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
      setIsLoading(false);
      return;
    }

    const fetchThreads = async () => {
      try {
        // Get all messages involving current user
        const { data: messages, error: messagesError } = await client
          .from('messages')
          .select('*')
          .or(`sender_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`)
          .order('created_at', { ascending: false });

        if (messagesError) throw messagesError;

        // Group messages by conversation partner
        const threadMap = new Map<string, { lastMessage: Message; unreadCount: number }>();
        
        messages?.forEach((msg) => {
          const partnerId = msg.sender_id === currentUserId ? msg.receiver_id : msg.sender_id;
          
          if (!threadMap.has(partnerId)) {
            const unreadCount = msg.receiver_id === currentUserId && !msg.read_at ? 1 : 0;
            threadMap.set(partnerId, { lastMessage: msg, unreadCount });
          } else {
            // Count unread messages
            if (msg.receiver_id === currentUserId && !msg.read_at) {
              const existing = threadMap.get(partnerId)!;
              existing.unreadCount += 1;
            }
          }
        });

        // Fetch user details for each conversation partner
        const partnerIds = Array.from(threadMap.keys());
        if (partnerIds.length === 0) {
          setThreads([]);
          setIsLoading(false);
          return;
        }

        const { data: users, error: usersError } = await client
          .from('users')
          .select('*')
          .in('id', partnerIds);

        if (usersError) throw usersError;

        // Build thread list
        const threadList: ChatThread[] = users?.map((user) => {
          const threadData = threadMap.get(user.id)!;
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
        }) || [];

        // Sort by timestamp
        threadList.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

        setThreads(threadList);
      } catch (err) {
        setError(err as Error);
        console.error('Error fetching chat threads:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchThreads();

    // Subscribe to new messages
    const channel = client
      .channel('chat-threads-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `or(sender_id.eq.${currentUserId},receiver_id.eq.${currentUserId})`,
        },
        () => {
          // Refetch threads on any message change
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
