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
      return { available: false, handle, suggestions: [] };
    }

    // Validate format first
    const validation = validateHandleFormat(handle);
    if (!validation.isValid) {
      return { available: false, handle, suggestions: [] };
    }

    const normalized = normalizeHandle(handle);

    try {
      // Prefer server-side availability check that respects reservations.
      // Defined in `supabase/migrations/20260207000003_handle_registry.sql`.
      const { data: availableData, error: availableError } = await supabase
        .rpc('is_handle_available', { check_handle: normalized });

      if (availableError) {
        // Common cause: function exists but is not granted to the current PostgREST role (e.g. `anon`).
        // PostgREST reports this as PGRST202 "Could not find the function ... in the schema cache".
        console.error('[HandleRegistry] Error checking availability (rpc):', availableError);

        // Fallback: best-effort client-side existence check (may fail under RLS for anon).
        try {
          const { data: existing, error: existingErr } = await supabase
            .from('users')
            .select('id')
            .eq('handle', normalized)
            .limit(1);

          if (!existingErr && (existing?.length ?? 0) > 0) {
            const suggestions = await this.getSuggestions(normalized);
            return { available: false, handle: normalized, suggestions };
          }
        } catch {
          // ignore
        }

        return { available: false, handle: normalized, suggestions: [] };
      }

      const available = Boolean(availableData);

      if (!available) {
        const suggestions = await this.getSuggestions(normalized);
        return { available: false, handle: normalized, suggestions };
      }

      return { available: true, handle: normalized };
    } catch (error) {
      console.error('[HandleRegistry] Error checking availability:', error);
      return { available: false, handle: normalized, suggestions: [] };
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

      // Update user's handle
      const { error } = await supabase
        .from('users')
        .update({
          handle: normalized,
          handle_changed_at: new Date().toISOString(),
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
  } | null> {
    if (!isSupabaseConfigured || !supabase) {
      return null;
    }

    const normalized = normalizeHandle(handle);

    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, handle, full_name, avatar_url, verified')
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
