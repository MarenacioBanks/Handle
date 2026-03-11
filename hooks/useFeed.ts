import { useCallback, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { Database } from '@/lib/database.types';

type FeedUserPreview = Pick<
  Database['public']['Tables']['users']['Row'],
  'id' | 'handle' | 'full_name' | 'avatar_url'
>;

type FeedItem = Database['public']['Tables']['feed_items']['Row'] & {
  user?: FeedUserPreview;
};

export function useFeed(limit: number = 20) {
  const [feedItems, setFeedItems] = useState<FeedItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchFeed = useCallback(async (opts: { refreshing?: boolean } = {}) => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      setFeedItems([]);
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }

    if (opts.refreshing) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      const { data, error } = await client
        .from('feed_items')
        .select(
          `
          *,
          user:user_id(id, handle, full_name, avatar_url)
        `
        )
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      setFeedItems(data || []);
      setError(null);
    } catch (err) {
      setError(err as Error);
      console.error('Error fetching feed:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [limit]);

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      setIsLoading(false);
      return;
    }

    fetchFeed().catch((err) => {
      setError(err as Error);
      setIsLoading(false);
    });

    const channel = client
      .channel('feed-changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'feed_items',
        },
        async (payload) => {
          const { data } = await client
            .from('feed_items')
            .select(
              `
              *,
              user:user_id(id, handle, full_name, avatar_url)
            `
            )
            .eq('id', payload.new.id)
            .single();

          if (data) {
            setFeedItems((prev) => {
              const deduped = prev.filter((item) => item.id !== data.id);
              return [data, ...deduped].slice(0, limit);
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'feed_items',
        },
        async (payload) => {
          const { data } = await client
            .from('feed_items')
            .select(
              `
              *,
              user:user_id(id, handle, full_name, avatar_url)
            `
            )
            .eq('id', payload.new.id)
            .single();

          if (data) {
            setFeedItems((prev) => prev.map((item) => (item.id === data.id ? data : item)));
          }
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [fetchFeed, limit]);

  const createPost = async (content: string, userId: string, mediaUrl?: string) => {
    const client = supabase;
    if (!client) throw new Error('Cloud backend not configured');

    try {
      const { error } = await client.from('feed_items').insert({
        user_id: userId,
        content,
        media_url: mediaUrl || null,
      });

      if (error) throw error;
    } catch (err) {
      console.error('Error creating post:', err);
      throw err;
    }
  };

  const likePost = async (postId: string) => {
    const client = supabase;
    if (!client) return;

    try {
      const { data: currentPost } = await client
        .from('feed_items')
        .select('likes_count')
        .eq('id', postId)
        .single();

      if (currentPost) {
        const currentLikes = currentPost.likes_count ?? 0;
        const { error } = await client
          .from('feed_items')
          .update({ likes_count: currentLikes + 1 })
          .eq('id', postId);

        if (error) throw error;
      }
    } catch (err) {
      console.error('Error liking post:', err);
    }
  };

  const refresh = async () => {
    await fetchFeed({ refreshing: true });
  };

  return { feedItems, isLoading, isRefreshing, error, createPost, likePost, refresh };
}
