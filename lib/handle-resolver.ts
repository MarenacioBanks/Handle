import { isSupabaseConfigured } from './supabase';
import { normalizeHandle } from './handle-validation';
import { handleRegistry } from './handle-registry';
import { realtimeService, type PresenceState } from './realtime';

export type HandleCapabilities = {
  messaging: boolean;
  voice: boolean;
  video: boolean;
  presence: boolean;
  email: boolean;
};

export type HandleEndpoints = {
  /** Internal Handle user id */
  userId: string;
  /** SIP URI for voice/video calls (e.g. sip:john@handle.app) */
  sipUri?: string;
  /** Email alias for this handle (e.g. john@handle.app) */
  emailAlias?: string;
  /** Supabase Realtime channel used for WebRTC call signaling */
  webrtcCallChannel?: string;
  /** Supabase Realtime channel used for message inserts */
  messagingTable?: 'messages';
};

export type ResolvedHandle = {
  input: string;
  handle: string;
  user: {
    id: string;
    handle: string;
    full_name: string;
    avatar_url: string | null;
    verified: boolean;
    sip_uri?: string | null;
    email_alias?: string | null;
  };
  presence: PresenceState | null;
  capabilities: HandleCapabilities;
  endpoints: HandleEndpoints;
};

export type ResolveHandleOptions = {
  /** If true, treat missing presence data as offline instead of null. */
  assumeOfflineWhenUnknown?: boolean;
};

/**
 * Resolve a Handle (e.g. "@alex" or "alex") into a canonical identity bundle.
 *
 * This is the repo's equivalent of the HandleV5 `GET /resolve/@handle` concept.
 *
 * Notes on current implementation constraints:
 * - Presence is only available if the current client previously called `realtimeService.initializePresence()`.
 * - Endpoints/capabilities are derived from app configuration, not per-user device routing metadata (yet).
 */
export async function resolveHandle(
  rawHandle: string,
  options: ResolveHandleOptions = {}
): Promise<ResolvedHandle> {
  const handle = normalizeHandle(rawHandle);

  const user = await handleRegistry.getUserByHandle(handle);
  if (!user) {
    throw new Error(`Handle not found: @${handle}`);
  }

  const presence = realtimeService.getPresenceForUser(user.id);

  const capabilities: HandleCapabilities = {
    messaging: isSupabaseConfigured,
    voice: isSupabaseConfigured,
    video: isSupabaseConfigured,
    presence: isSupabaseConfigured,
    email: Boolean(user.email_alias),
  };

  const resolvedPresence: PresenceState | null = (() => {
    if (presence) return presence;
    if (!options.assumeOfflineWhenUnknown) return null;

    return {
      user_id: user.id,
      handle: user.handle,
      status: 'offline',
      last_seen: new Date(0).toISOString(),
      persona: 'personal',
    };
  })();

  const endpoints: HandleEndpoints = {
    userId: user.id,
    sipUri: user.sip_uri ?? undefined,
    emailAlias: user.email_alias ?? undefined,
    webrtcCallChannel: isSupabaseConfigured ? `calls:${user.id}` : undefined,
    messagingTable: isSupabaseConfigured ? 'messages' : undefined,
  };

  return {
    input: rawHandle,
    handle,
    user,
    presence: resolvedPresence,
    capabilities,
    endpoints,
  };
}

export async function resolveHandleOrNull(rawHandle: string): Promise<ResolvedHandle | null> {
  try {
    return await resolveHandle(rawHandle);
  } catch {
    return null;
  }
}

export async function resolveHandlesBatch(handles: string[]): Promise<ResolvedHandle[]> {
  const results: ResolvedHandle[] = [];
  for (const h of handles) {
    const resolved = await resolveHandleOrNull(h);
    if (resolved) results.push(resolved);
  }
  return results;
}
