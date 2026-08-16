import { supabase, isSupabaseConfigured } from './supabase';
import { normalizeHandle, validateHandleFormat, generateHandleSuggestions } from './handle-validation';
import type { HandleValidationResult, HandleAvailabilityResult } from './handle-validation';

/**
 * Handle Registry Service
 * Manages handle registration, availability checks, and search
 */
class HandleRegistryService {
  /**
   * Check if handle is available
   */
  async checkAvailability(handle: string): Promise<HandleAvailabilityResult> {
    if (!isSupabaseConfigured || !supabase) {
      // Supabase not configured — allow submission; server enforces uniqueness.
      return { available: true, handle, networkError: true };
    }

    // Validate format first
    const validation = validateHandleFormat(handle);
    if (!validation.isValid) {
      return { available: false, handle, suggestions: [] };
    }

    const normalized = normalizeHandle(handle);

    try {
      // ── Attempt 1: server-side RPC (works for both anon and authenticated) ──
      // The function is SECURITY DEFINER so it bypasses RLS.
      const { data: availableData, error: availableError } = await supabase
        .rpc('is_handle_available', { check_handle: normalized });

      if (!availableError) {
        // RPC succeeded — use the result directly
        const available = Boolean(availableData);
        if (!available) {
          const suggestions = await this.getSuggestions(normalized);
          return { available: false, handle: normalized, suggestions };
        }
        return { available: true, handle: normalized };
      }

      // ── RPC failed — classify the error ──
      const isNetworkError =
        !availableError.code ||
        availableError.code === '' ||
        availableError.message?.includes('NetworkError') ||
        availableError.message?.includes('fetch') ||
        availableError.message?.includes('Failed to fetch');

      if (isNetworkError) {
        console.warn('[HandleRegistry] Network error checking availability (rpc):', availableError.message);
        // Don't block the user — handle uniqueness is enforced server-side on submit.
        return { available: true, handle: normalized, networkError: true };
      }

      // Non-network error (e.g. PGRST202 — function not found in schema cache).
      console.warn('[HandleRegistry] RPC error (falling back to direct query):', availableError.code, availableError.message);

      // ── Attempt 2: direct table query fallback ──
      // This may fail for anon users due to RLS, which is fine — we handle that below.
      try {
        const { data: existing, error: existingErr } = await supabase
          .from('users')
          .select('id')
          .eq('handle', normalized)
          .limit(1);

        if (!existingErr) {
          if ((existing?.length ?? 0) > 0) {
            const suggestions = await this.getSuggestions(normalized);
            return { available: false, handle: normalized, suggestions };
          }
          // Handle not found in users table — treat as available
          return { available: true, handle: normalized };
        }

        // Fallback query also failed — likely RLS blocking anon access.
        // Check if it's a network error or an auth/permission error.
        const isFallbackNetworkError =
          !existingErr.code ||
          existingErr.code === '' ||
          existingErr.message?.includes('NetworkError') ||
          existingErr.message?.includes('fetch');

        if (isFallbackNetworkError) {
          return { available: true, handle: normalized, networkError: true };
        }

        // Permission/RLS error (e.g. anon can't read users table).
        // Don't block the user — allow submission. The DB has a unique
        // constraint on handle, so a duplicate will be rejected on save.
        console.warn('[HandleRegistry] Fallback query blocked (likely RLS for anon):', existingErr.code);
        return { available: true, handle: normalized, networkError: true };
      } catch {
        // Fallback threw unexpectedly — allow submission.
        return { available: true, handle: normalized, networkError: true };
      }
    } catch (error) {
      // Top-level catch — network or unexpected error
      console.error('[HandleRegistry] Error checking availability:', error);
      // Always allow submission when we can't verify — server enforces uniqueness.
      return { available: true, handle: normalized, networkError: true };
    }
  }

  /**
   * Register a new handle for a user
   */
  async registerHandle(userId: string, handle: string): Promise<{
    success: boolean;
    error?: string;
    handle?: string;
  }> {
    if (!isSupabaseConfigured || !supabase) {
      return { success: false, error: 'Supabase not configured' };
    }

    // Validate format
    const validation = validateHandleFormat(handle);
    if (!validation.isValid) {
      return { success: false, error: validation.error };
    }

    const normalized = normalizeHandle(handle);

    try {
      // Check availability (respects reservations)
      const availability = await this.checkAvailability(normalized);
      if (!availability.available) {
        // If unavailable due to reservation, see if this user owns the reservation.
        const { data: reservation, error: reservationError } = await supabase
          .from('handle_reservations')
          .select('user_id, expires_at')
          .eq('handle', normalized)
          .maybeSingle();

        if (reservationError) {
          console.error('[HandleRegistry] Error checking reservation:', reservationError);
          return { success: false, error: 'Handle is not available' };
        }

        const isOwnedAndValid =
          reservation?.user_id === userId &&
          (!reservation.expires_at || new Date(reservation.expires_at).getTime() > Date.now());

        if (!isOwnedAndValid) {
          return { success: false, error: 'Handle is not available' };
        }
      }

      // Update user's handle (DB trigger auto-generates sip_uri + email_alias,
      // but we also set them here as a client-side fallback)
      const sipDomain = process.env.EXPO_PUBLIC_SIP_DOMAIN || 'handle.app';
      const emailDomain = 'handle.app';
      const { error } = await supabase
        .from('users')
        .update({
          handle: normalized,
          handle_changed_at: new Date().toISOString(),
          sip_uri: `sip:${normalized}@${sipDomain}`,
          email_alias: `${normalized}@${emailDomain}`,
        })
        .eq('id', userId);

      if (error) {
        console.error('[HandleRegistry] Error registering handle:', error);
        return { success: false, error: 'Failed to register handle' };
      }

      // Clear any reservation for this handle (best-effort)
      try {
        await supabase
          .from('handle_reservations')
          .delete()
          .eq('handle', normalized)
          .eq('user_id', userId);
      } catch {
        // ignore
      }

      return { success: true, handle: normalized };
    } catch (error) {
      console.error('[HandleRegistry] Error registering handle:', error);
      return { success: false, error: 'Failed to register handle' };
    }
  }

  /**
   * Search for users by handle
   */
  async searchByHandle(query: string, limit: number = 10): Promise<Array<{
    id: string;
    handle: string;
    full_name: string;
    avatar_url: string | null;
    verified: boolean;
  }>> {
    if (!isSupabaseConfigured || !supabase) {
      return [];
    }

    const normalized = normalizeHandle(query);

    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, handle, full_name, avatar_url, verified')
        .ilike('handle', `${normalized}%`)
        .limit(limit);

      if (error) {
        console.error('[HandleRegistry] Error searching handles:', error);
        return [];
      }

      return (data || []).map((u) => ({
        ...u,
        verified: Boolean(u.verified),
      }));
    } catch (error) {
      console.error('[HandleRegistry] Error searching handles:', error);
      return [];
    }
  }

  /**
   * Get user by exact handle
   */
  async getUserByHandle(handle: string): Promise<{
    id: string;
    handle: string;
    full_name: string;
    avatar_url: string | null;
    verified: boolean;
    sip_uri?: string | null;
    email_alias?: string | null;
  } | null> {
    if (!isSupabaseConfigured || !supabase) {
      return null;
    }

    const normalized = normalizeHandle(handle);

    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, handle, full_name, avatar_url, verified, sip_uri, email_alias')
        .eq('handle', normalized)
        .maybeSingle();

      if (error) {
        console.error('[HandleRegistry] Error getting user by handle:', error);
        return null;
      }

      return data
        ? {
            ...data,
            verified: Boolean(data.verified),
          }
        : null;
    } catch (error) {
      console.error('[HandleRegistry] Error getting user by handle:', error);
      return null;
    }
  }

  /**
   * Generate handle suggestions based on name
   */
  /**
   * Look up a user by their auth user id.
   * Returns handle, display name, avatar, etc. — the same shape as
   * `getUserByHandle` so callers can use either method interchangeably.
   */
  async getUserById(userId: string): Promise<{
    id: string;
    handle: string;
    full_name: string;
    avatar_url: string | null;
    verified: boolean;
    sip_uri?: string | null;
    email_alias?: string | null;
  } | null> {
    if (!isSupabaseConfigured || !supabase) return null;
    if (!userId) return null;

    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, handle, full_name, avatar_url, verified, sip_uri, email_alias')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.error('[HandleRegistry] Error getting user by id:', error);
        return null;
      }

      return data
        ? { ...data, verified: Boolean(data.verified) }
        : null;
    } catch (error) {
      console.error('[HandleRegistry] Error getting user by id:', error);
      return null;
    }
  }

  /**
   * Batch-resolve a list of user ids into their profile info.
   * Returns a Map of userId → user profile.
   */
  async getUsersByIds(userIds: string[]): Promise<Map<string, {
    id: string;
    handle: string;
    full_name: string;
    avatar_url: string | null;
  }>> {
    const result = new Map<string, { id: string; handle: string; full_name: string; avatar_url: string | null }>();
    if (!isSupabaseConfigured || !supabase) return result;

    const unique = [...new Set(userIds.filter(Boolean))];
    if (unique.length === 0) return result;

    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, handle, full_name, avatar_url')
        .in('id', unique);

      if (error) {
        console.error('[HandleRegistry] Error batch-resolving users:', error);
        return result;
      }

      for (const row of data ?? []) {
        result.set(row.id, row);
      }
    } catch (error) {
      console.error('[HandleRegistry] Error batch-resolving users:', error);
    }
    return result;
  }

  async getSuggestions(baseName: string): Promise<string[]> {
    if (!isSupabaseConfigured || !supabase) {
      return [];
    }

    const suggestions = generateHandleSuggestions(baseName);

    try {
      // Check which suggestions are available
      const { data, error } = await supabase
        .from('users')
        .select('handle')
        .in('handle', suggestions);

      if (error) {
        console.error('[HandleRegistry] Error checking suggestions:', error);
        return suggestions;
      }

      const takenHandles = new Set(data?.map((u) => u.handle) || []);
      return suggestions.filter((s) => !takenHandles.has(s));
    } catch (error) {
      console.error('[HandleRegistry] Error checking suggestions:', error);
      return suggestions;
    }
  }

  /**
   * Reserve a handle temporarily (for onboarding)
   */
  async reserveHandle(handle: string, userId: string, expiresInMinutes: number = 15): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) {
      return false;
    }

    const validation = validateHandleFormat(handle);
    if (!validation.isValid) return false;

    const normalized = normalizeHandle(handle);

    // Ensure expired reservations don't block new reservations.
    try {
      await supabase.rpc('cleanup_expired_reservations');
    } catch {
      // ignore; function may not be granted in some environments
    }

    // Check availability (respects reservations)
    const availability = await this.checkAvailability(normalized);
    if (!availability.available) return false;

    const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000).toISOString();

    // Upsert to allow refreshing the reservation for the same user.
    // If another user has reserved it, the unique constraint on `handle` will fail.
    const { error } = await supabase
      .from('handle_reservations')
      .upsert(
        {
          handle: normalized,
          user_id: userId,
          expires_at: expiresAt,
        },
        { onConflict: 'handle' }
      );

    if (error) {
      console.error('[HandleRegistry] Error reserving handle:', error);
      return false;
    }

    return true;
  }

  /**
   * Release a previously reserved handle (best-effort).
   */
  async releaseHandleReservation(handle: string, userId: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) return;

    const normalized = normalizeHandle(handle);
    try {
      await supabase
        .from('handle_reservations')
        .delete()
        .eq('handle', normalized)
        .eq('user_id', userId);
    } catch (e) {
      console.error('[HandleRegistry] Error releasing reservation:', e);
    }
  }

  /**
   * Get handle history for a user (if tracked)
   */
  async getHandleHistory(userId: string): Promise<Array<{
    handle: string;
    changed_at: string;
  }>> {
    if (!isSupabaseConfigured || !supabase) {
      return [];
    }

    try {
      const { data, error } = await supabase
        .from('handle_history')
        .select('new_handle, changed_at')
        .eq('user_id', userId)
        .order('changed_at', { ascending: false });

      if (error) {
        console.error('[HandleRegistry] Error getting handle history:', error);
        return [];
      }

      return (data || []).map((row) => ({
        handle: row.new_handle,
        changed_at: row.changed_at ?? new Date().toISOString(),
      }));
    } catch (e) {
      console.error('[HandleRegistry] Error getting handle history:', e);
      return [];
    }
  }

  /**
   * Batch check handle availability
   */
  async checkBatchAvailability(handles: string[]): Promise<Map<string, boolean>> {
    if (!isSupabaseConfigured || !supabase) {
      return new Map();
    }

    const normalized = handles.map(normalizeHandle);

    try {
      const { data, error } = await supabase
        .from('users')
        .select('handle')
        .in('handle', normalized);

      if (error) {
        console.error('[HandleRegistry] Error batch checking:', error);
        return new Map();
      }

      const takenHandles = new Set(data?.map((u) => u.handle) || []);
      const result = new Map<string, boolean>();

      normalized.forEach((handle) => {
        result.set(handle, !takenHandles.has(handle));
      });

      return result;
    } catch (error) {
      console.error('[HandleRegistry] Error batch checking:', error);
      return new Map();
    }
  }
}

export const handleRegistry = new HandleRegistryService();
