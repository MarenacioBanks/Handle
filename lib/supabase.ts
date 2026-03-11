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
