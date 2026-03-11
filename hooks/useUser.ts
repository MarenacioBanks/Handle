import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { Database } from '@/lib/database.types';

type User = Database['public']['Tables']['users']['Row'];

export function useUser() {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Create a deterministic, unique placeholder handle for newly created auth users.
  // This is used only when `public.users` doesn't yet have a row for an authenticated user.
  const getPlaceholderHandle = (userId: string) => {
    const compact = userId.replace(/-/g, '').toLowerCase();
    return `user_${compact.slice(0, 10)}`;
  };

  const ensureUserRow = async (client: NonNullable<typeof supabase>, authUser: any): Promise<User | null> => {
    try {
      // 1) Try to read the row first.
      const { data: existing, error: existingError } = await client
        .from('users')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      if (existingError && existingError.code !== 'PGRST116') {
        throw existingError;
      }
      if (existing) return existing as User;

      // 2) No row yet: best-effort provision it.
      // Note: Requires RLS policy allowing users to insert their own profile (id = auth.uid()).
      const placeholderHandle = getPlaceholderHandle(authUser.id);
      const fullName = authUser?.user_metadata?.full_name || authUser?.email || 'User';

      const { error: upsertError } = await client
        .from('users')
        .upsert(
          {
            id: authUser.id,
            handle: placeholderHandle,
            full_name: fullName,
            email: authUser?.email ?? null,
          } as any,
          { onConflict: 'id' }
        );

      if (upsertError) {
        console.warn('[useUser] Unable to provision public.users row:', upsertError);
        return null;
      }

      // 3) Re-read.
      const { data: created, error: createdError } = await client
        .from('users')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      if (createdError) {
        console.warn('[useUser] Unable to load public.users row after provisioning:', createdError);
        return null;
      }

      return (created ?? null) as User | null;
    } catch (e) {
      console.warn('[useUser] ensureUserRow failed:', e);
      return null;
    }
  };

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      setIsLoading(false);
      return;
    }

    // Get current user
    const fetchUser = async () => {
      try {
        // `getUser()` can throw AuthSessionMissingError if there is no persisted session.
        // Use `getSession()` first to avoid noisy errors on cold start.
        const { data: sessionData, error: sessionError } = await client.auth.getSession();
        if (sessionError) throw sessionError;

        const authUser = sessionData.session?.user ?? null;

        if (authUser) {
          const ensured = await ensureUserRow(client, authUser);
          setUser(ensured);
        } else {
          setUser(null);
        }
      } catch (err: any) {
        const name = err?.name;
        if (name !== 'AuthSessionMissingError') {
          console.error('Error fetching user:', err);
        }
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };

    fetchUser();

    // Subscribe to auth changes
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        const ensured = await ensureUserRow(client, session.user);
        setUser(ensured);
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
      }
    });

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

      const { error } = await client.from('users').update(updates).eq('id', user.id);

      if (error) throw error;

      // Update local state
      setUser((prev) => (prev ? { ...prev, ...updates } : null));
    } catch (err) {
      console.error('Error updating user:', err);
      throw err;
    }
  };

  return { user, isLoading, updateUser };
}
