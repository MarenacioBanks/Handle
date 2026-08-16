import { useEffect, useState, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import * as Haptics from 'expo-haptics';

// ── Types ────────────────────────────────────────────────────────────────

export interface MailMessage {
  id: string;
  user_id: string;
  direction: 'inbound' | 'outbound';
  from_address: string;
  from_name: string | null;
  to_address: string;
  to_name: string | null;
  subject: string;
  body_text: string | null;
  body_html: string | null;
  thread_id: string | null;
  in_reply_to: string | null;
  read_at: string | null;
  starred: boolean;
  archived: boolean;
  provider_id: string | null;
  sent_at: string;
  created_at: string;
}

export interface MailThread {
  thread_id: string;
  subject: string;
  participants: string[];
  last_message: MailMessage;
  message_count: number;
  unread_count: number;
}

type MailFilter = 'all' | 'inbox' | 'sent' | 'starred' | 'unread';

// ── Hook: useMailbox ─────────────────────────────────────────────────────
// Fetches the current user's emails grouped into threads.

export function useMailbox(userId: string | undefined, filter: MailFilter = 'all') {
  const [threads, setThreads] = useState<MailThread[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchMail = useCallback(async () => {
    const client = supabase;
    if (!isSupabaseConfigured || !client || !userId) {
      setThreads([]);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);

      let query = client
        .from('mailbox')
        .select('*')
        .eq('user_id', userId)
        .eq('archived', false)
        .order('sent_at', { ascending: false });

      if (filter === 'inbox') query = query.eq('direction', 'inbound');
      if (filter === 'sent') query = query.eq('direction', 'outbound');
      if (filter === 'starred') query = query.eq('starred', true);
      if (filter === 'unread') query = query.is('read_at', null).eq('direction', 'inbound');

      const { data, error: fetchError } = await query.limit(200);

      if (fetchError) throw fetchError;

      // Group messages into threads
      const threadMap = new Map<string, MailMessage[]>();
      for (const msg of (data ?? []) as MailMessage[]) {
        const key = msg.thread_id ?? msg.id;
        const existing = threadMap.get(key) ?? [];
        existing.push(msg);
        threadMap.set(key, existing);
      }

      const grouped: MailThread[] = [];
      for (const [threadId, messages] of threadMap) {
        messages.sort((a, b) => new Date(b.sent_at).getTime() - new Date(a.sent_at).getTime());
        const lastMessage = messages[0];

        const participantSet = new Set<string>();
        for (const m of messages) {
          participantSet.add(m.from_address);
          participantSet.add(m.to_address);
        }

        grouped.push({
          thread_id: threadId,
          subject: lastMessage.subject || '(no subject)',
          participants: Array.from(participantSet),
          last_message: lastMessage,
          message_count: messages.length,
          unread_count: messages.filter(m => m.direction === 'inbound' && !m.read_at).length,
        });
      }

      // Sort threads by last message time
      grouped.sort((a, b) =>
        new Date(b.last_message.sent_at).getTime() - new Date(a.last_message.sent_at).getTime()
      );

      setThreads(grouped);
      setError(null);
    } catch (err) {
      setError(err as Error);
      console.error('[useMailbox] Error fetching mail:', err);
    } finally {
      setIsLoading(false);
    }
  }, [userId, filter]);

  // Initial fetch
  useEffect(() => {
    fetchMail();
  }, [fetchMail]);

  // Realtime subscription for new emails
  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client || !userId) return;

    const channel = client
      .channel(`mailbox:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'mailbox',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          fetchMail();
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [userId, fetchMail]);

  return { threads, isLoading, error, refresh: fetchMail };
}

// ── Hook: useMailThread ──────────────────────────────────────────────────
// Fetches all messages in a specific email thread.

export function useMailThread(userId: string | undefined, threadId: string | undefined) {
  const [messages, setMessages] = useState<MailMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchThread = useCallback(async () => {
    const client = supabase;
    if (!isSupabaseConfigured || !client || !userId || !threadId) {
      setMessages([]);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const { data, error: fetchError } = await client
        .from('mailbox')
        .select('*')
        .eq('user_id', userId)
        .or(`thread_id.eq.${threadId},id.eq.${threadId}`)
        .order('sent_at', { ascending: true });

      if (fetchError) throw fetchError;
      setMessages((data ?? []) as MailMessage[]);
      setError(null);
    } catch (err) {
      setError(err as Error);
    } finally {
      setIsLoading(false);
    }
  }, [userId, threadId]);

  useEffect(() => {
    fetchThread();
  }, [fetchThread]);

  // Realtime for thread updates
  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client || !userId || !threadId) return;

    const channel = client
      .channel(`mailthread:${threadId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'mailbox',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const msg = payload.new as MailMessage;
          if (msg.thread_id === threadId || msg.id === threadId) {
            setMessages(prev => {
              if (prev.some(m => m.id === msg.id)) return prev;
              return [...prev, msg].sort(
                (a, b) => new Date(a.sent_at).getTime() - new Date(b.sent_at).getTime()
              );
            });
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [userId, threadId]);

  // Mark all inbound messages in thread as read
  const markThreadRead = useCallback(async () => {
    const client = supabase;
    if (!client || !userId || !threadId) return;

    const unreadIds = messages
      .filter(m => m.direction === 'inbound' && !m.read_at)
      .map(m => m.id);

    if (unreadIds.length === 0) return;

    try {
      await client
        .from('mailbox')
        .update({ read_at: new Date().toISOString() })
        .in('id', unreadIds);
    } catch (err) {
      console.error('[useMailThread] Error marking as read:', err);
    }
  }, [messages, userId, threadId]);

  return { messages, isLoading, error, refresh: fetchThread, markThreadRead };
}
