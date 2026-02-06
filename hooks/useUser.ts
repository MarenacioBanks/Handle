import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { Database } from '@/lib/database.types';

type User = Database['public']['Tables']['users']['Row'];

export function useUser() {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      setIsLoading(false);
      return;
    }

    // Get current user
    const fetchUser = async () => {
      try {
        const { data: { user: authUser }, error: authError } = await client.auth.getUser();

        if (authError) throw authError;

        if (authUser) {
          // Fetch user profile
          const { data, error: profileError } = await client
            .from('users')
            .select('*')
            .eq('id', authUser.id)
            .single();

          if (profileError && profileError.code !== 'PGRST116') {
            throw profileError;
          }

          setUser(data);
        }
      } catch (err) {
        setError(err as Error);
        console.error('Error fetching user:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchUser();

    // Subscribe to auth changes
    const { data: { subscription } } = client.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_IN' && session?.user) {
          // Fetch user profile
          const { data } = await client
            .from('users')
            .select('*')
            .eq('id', session.user.id)
            .single();

          setUser(data);
        } else if (event === 'SIGNED_OUT') {
          setUser(null);
        }
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const updateUser = async (updates: Partial<User>) => {
    const client = supabase;
    if (!client) {
      throw new Error('Cloud backend not configured');
    }
    try {
      if (!user) throw new Error('No user logged in');

      const { error } = await client
        .from('users')
        .update(updates)
        .eq('id', user.id);

      if (error) throw error;

      // Update local state
      setUser((prev) => (prev ? { ...prev, ...updates } : null));
    } catch (err) {
      console.error('Error updating user:', err);
      throw err;
    }
  };

  return { user, isLoading, error, updateUser };
}
