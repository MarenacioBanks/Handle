import { router } from 'expo-router';
import type { Href } from 'expo-router';

/**
 * Safe back navigation — falls back to a route when there is no history.
 * Use this everywhere instead of a naked router.back() to silence the
 * "GO_BACK was not handled by any navigator" warning.
 */
export function safeBack(fallback: Href = '/(tabs)') {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}

type RouteParams = { userId?: string | null; handle?: string | null };

function normalizeHandle(handle: string): string {
  const h = handle.trim();
  return h.startsWith('@') ? h : `@${h}`;
}

/**
 * Typed route helpers (expo-router prefers `{ pathname, params }` over dynamic strings).
 */
export function toChatRoute(params: RouteParams): Href {
  if (params.handle) {
    return { pathname: '/chat/[id]', params: { id: normalizeHandle(params.handle) } };
  }
  if (params.userId) {
    return { pathname: '/chat/[id]', params: { id: params.userId } };
  }
  throw new Error('Missing userId/handle for chat route');
}

export function toVoiceCallRoute(params: RouteParams): Href {
  if (params.handle) {
    return { pathname: '/voice-call/[id]', params: { id: normalizeHandle(params.handle) } };
  }
  if (params.userId) {
    return { pathname: '/voice-call/[id]', params: { id: params.userId } };
  }
  throw new Error('Missing userId/handle for voice call route');
}

export function toVideoCallRoute(params: RouteParams): Href {
  if (params.handle) {
    return { pathname: '/video-call/[id]', params: { id: normalizeHandle(params.handle) } };
  }
  if (params.userId) {
    return { pathname: '/video-call/[id]', params: { id: params.userId } };
  }
  throw new Error('Missing userId/handle for video call route');
}

export function toDialerRoute(mode?: 'chat' | 'voice' | 'video'): Href {
  if (mode) {
    return { pathname: '/dialer', params: { mode } };
  }
  return { pathname: '/dialer' };
}

export function toEmailRoute(params: { userId: string; email: string }): Href {
  return { pathname: '/email/[id]', params: { id: params.userId, email: params.email } };
}

export function toInboxRoute(): Href {
  return { pathname: '/inbox' };
}
