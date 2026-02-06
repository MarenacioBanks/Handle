import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { Database } from '@/lib/database.types';

type FeedItem = Database['public']['Tables']['feed_items']['Row'] & {
  user?: Database['public']['Tables']['users']['Row'];
};

export function useFeed(limit: number = 20) {
  const [feedItems, setFeedItems] = useState<FeedItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      setIsLoading(false);
      return;
    }

    // Fetch initial feed items
    const fetchFeed = async () => {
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
      } catch (err) {
        setError(err as Error);
        console.error('Error fetching feed:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchFeed();

    // Subscribe to real-time updates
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
          // Fetch the full feed item with user data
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
            setFeedItems((prev) => [data, ...prev].slice(0, limit));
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
        (payload) => {
          setFeedItems((prev) =>
            prev.map((item) => (item.id === payload.new.id ? { ...item, ...payload.new } : item))
          );
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [limit]);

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
      // Get current likes count
      const { data: currentPost } = await client
        .from('feed_items')
        .select('likes_count')
        .eq('id', postId)
        .single();

      if (currentPost) {
        const { error } = await client
          .from('feed_items')
          .update({ likes_count: currentPost.likes_count + 1 })
          .eq('id', postId);

        if (error) throw error;
      }
    } catch (err) {
      console.error('Error liking post:', err);
    }
  };

  return { feedItems, isLoading, error, createPost, likePost };
}
