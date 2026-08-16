import 'react-native-url-polyfill/auto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import { Database } from './database.types';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
// Prefer the standard Expo naming, but accept legacy/alternate key names.
const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_KEY;

/**
 * Whether the Supabase configuration is present and valid.
 * When false, the app operates in Local/Prototype mode.
 */
export const isSupabaseConfigured: boolean = Boolean(supabaseUrl && supabaseAnonKey);

/**
 * The Supabase client instance with full TypeScript types.
 * Will be `null` when environment variables are missing (Local/Prototype mode).
 * Always check `isSupabaseConfigured` or guard with null checks before using.
 */
export const supabase: SupabaseClient<Database> | null = isSupabaseConfigured
  ? createClient<Database>(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

// Handle app state for token refresh — only when configured
if (supabase) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase!.auth.startAutoRefresh();
    } else {
      supabase!.auth.stopAutoRefresh();
    }
  });
}

/**
 * Verifies that PostgREST's schema cache includes the columns the app
 * depends on. Returns true when the schema looks correct, false when
 * a PGRST204 ("column not found") error is detected.
 *
 * Use this during startup or before the first message send to catch
 * stale-schema issues early and surface a clear log.
 *
 * To fix a failing schema check, run in Supabase SQL Editor:
 *   SELECT pg_notify('pgrst', 'reload schema');
 * or push the latest migrations:
 *   supabase db push
 */
export async function verifyMessageSchema(): Promise<boolean> {
  if (!supabase) return true; // no client = prototype mode, skip
  const { error } = await supabase
    .from('messages')
    .select('sender_id, receiver_id')
    .limit(0);
  if (error?.code === 'PGRST204') {
    console.error(
      '[Supabase] Schema cache miss — messages.receiver_id not found.\n' +
      'Run in SQL Editor:  SELECT pg_notify(\'pgrst\', \'reload schema\');\n' +
      'or:  supabase db push'
    );
    return false;
  }
  return true;
}

/**
 * Returns a list of missing required environment variable names.
 */
export function getMissingConfigKeys(): string[] {
  const missing: string[] = [];
  if (!supabaseUrl) missing.push('EXPO_PUBLIC_SUPABASE_URL');
  if (!supabaseAnonKey) {
    missing.push('EXPO_PUBLIC_SUPABASE_ANON_KEY');
    missing.push('EXPO_PUBLIC_SUPABASE_KEY');
  }
  return missing;
}

export type SupabaseConnectivityStatus =
  | 'ok'
  | 'paused'       // Project exists but not responding (free-tier pause)
  | 'cors'         // Reachable but CORS headers reject this origin
  | 'unauthorized' // Invalid or missing anon key
  | 'unreachable'  // DNS / network failure
  | 'unconfigured';

/**
 * Lightweight connectivity probe that distinguishes the most common failure modes.
 *
 * Call this on app startup or when showing a "cannot connect" state so you can
 * surface a precise message instead of a generic "network error".
 *
 * Typical fix per status:
 *   paused      → supabase.com dashboard → Resume project
 *   cors        → Dashboard → Settings → API → CORS origins → add dev URL
 *   unauthorized→ Check EXPO_PUBLIC_SUPABASE_ANON_KEY in .env
 *   unreachable → Check internet / VPN / firewall
 *   unconfigured→ Add EXPO_PUBLIC_SUPABASE_URL + EXPO_PUBLIC_SUPABASE_ANON_KEY to .env
 */
export async function checkSupabaseConnectivity(): Promise<SupabaseConnectivityStatus> {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseAnonKey) {
    return 'unconfigured';
  }

  try {
    const probeUrl = `${supabaseUrl}/rest/v1/?apikey=${supabaseAnonKey}`;
    const res = await fetch(probeUrl, {
      method: 'GET',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
      },
    });

    if (res.status === 200 || res.status === 404 || res.status === 405) {
      // Any real HTTP response means the project is reachable and CORS is fine.
      return 'ok';
    }
    if (res.status === 401 || res.status === 403) return 'unauthorized';
    return 'ok'; // unexpected status but the connection works
  } catch (err: any) {
    const msg = String(err?.message ?? err);

    // Network-level failure: no response at all.
    if (msg.includes('NetworkError') || msg.includes('Failed to fetch') || msg.includes('fetch')) {
      // Try a plain HTTPS HEAD to see if the host is reachable.
      try {
        await fetch(`${supabaseUrl}`, { method: 'HEAD', mode: 'no-cors' });
        // If we get here with no-cors, the host responded but CORS blocked us.
        return 'cors';
      } catch {
        return 'paused';
      }
    }

    return 'unreachable';
  }
}
