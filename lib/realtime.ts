import { supabase, isSupabaseConfigured } from './supabase';
import { logger } from './logger';
import { RealtimeChannel } from '@supabase/supabase-js';
import * as Haptics from 'expo-haptics';

export type PresenceStatus = 'available' | 'ghost' | 'in-mission' | 'offline';
// NOTE: The current Supabase `messages` table schema is defined in `lib/database.types.ts`.
// It uses `sender_id` and `receiver_id`, and does not include delivery status fields.
// UI-level message status.
// Note: The database schema only persists `read_at` currently.
export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read';

export interface RealtimeMessage {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string | null;
  created_at: string | null;
  read_at: string | null;
  media_url: string | null;
  media_type: string | null;
  media_size: number | null;
  media_mime_type: string | null;
  media_duration: number | null;
}

export interface PresenceState {
  user_id: string;
  handle: string;
  status: PresenceStatus;
  last_seen: string;
  persona: 'personal' | 'business' | 'ghost';
}

export interface CallSignal {
  type: 'offer' | 'answer' | 'ice-candidate' | 'hangup' | 'reject' | 'busy' | 'missed';
  from_user_id: string;
  to_user_id: string;
  from_handle: string;
  to_handle: string;
  call_type: 'voice' | 'video';
  sdp?: string;
  candidate?: any;
  reason?: string;
}

class RealtimeService {
  private messageChannel: RealtimeChannel | null = null;
  private presenceChannel: RealtimeChannel | null = null;
  private callChannel: RealtimeChannel | null = null;
  private currentUserId: string | null = null;

  /**
   * All registered call-signal handlers.  `initializeCallSignaling` appends to
   * this list instead of replacing the single callback — that way the global
   * incoming-call listener survives when a call-screen also calls initialize().
   */
  private _callSignalHandlers: Array<(signal: CallSignal) => void> = [];

  /** Typing channels keyed by conversationId for reuse. */
  private _typingChannels: Map<string, RealtimeChannel> = new Map();

  /** Last known presence snapshot keyed by user id */
  private lastPresenceStates: Record<string, PresenceState> = {};

  /**
   * Initialize real-time messaging channel
   */
  async initializeMessaging(userId: string, onMessage: (message: RealtimeMessage) => void) {
    if (!isSupabaseConfigured || !supabase) {
      console.warn('[Realtime] Messaging unavailable — Supabase not configured');
      return null;
    }

    this.currentUserId = userId;

    // Subscribe to messages for this user
    this.messageChannel = supabase
      .channel(`messages:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${userId}`,
        },
        (payload) => {
          const message = payload.new as RealtimeMessage;
          onMessage(message);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${userId}`,
        },
        (payload) => {
          const message = payload.new as RealtimeMessage;
          onMessage(message);
        }
      )
      .subscribe();

    return this.messageChannel;
  }

  /**
   * Initialize presence tracking
   */
  async initializePresence(
    userId: string,
    handle: string,
    initialStatus: PresenceStatus,
    onPresenceChange: (states: Record<string, PresenceState>) => void
  ) {
    if (!isSupabaseConfigured || !supabase) {
      console.warn('[Realtime] Presence unavailable — Supabase not configured');
      return null;
    }

    this.currentUserId = userId;

    this.presenceChannel = supabase.channel('online-users', {
      config: {
        presence: {
          key: userId,
        },
      },
    });

    // Track presence state
    this.presenceChannel
      .on('presence', { event: 'sync' }, () => {
        const state = this.presenceChannel?.presenceState();
        if (!state) return;

        const formattedState: Record<string, PresenceState> = {};
        Object.keys(state).forEach((key) => {
          const userStates = state[key];
          if (userStates && userStates.length > 0) {
            // Type assertion is safe here as we control the tracked data structure
            formattedState[key] = userStates[0] as unknown as PresenceState;
          }
        });

        this.lastPresenceStates = formattedState;
        onPresenceChange(formattedState);
      })
      .on('presence', { event: 'join' }, ({ key, newPresences }) => {
        logger.debug('[Realtime] User joined:', key, newPresences);

        const p = (newPresences?.[0] as unknown as PresenceState | undefined);
        if (p?.user_id) {
          this.lastPresenceStates[p.user_id] = p;
        }

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      })
      .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
        logger.debug('[Realtime] User left:', key, leftPresences);

        // Supabase presence leave doesn't always include the full payload shape.
        // Best-effort: remove by key (we use userId as key).
        if (typeof key === 'string') {
          delete this.lastPresenceStates[key];
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await this.presenceChannel?.track({
            user_id: userId,
            handle,
            status: initialStatus,
            last_seen: new Date().toISOString(),
            persona: 'personal',
          });
        }
      });

    return this.presenceChannel;
  }

  /**
   * Update presence status
   */
  async updatePresence(status: PresenceStatus) {
    if (this.presenceChannel && this.currentUserId) {
      const payload = {
        status,
        last_seen: new Date().toISOString(),
      };

      await this.presenceChannel.track(payload);

      // Keep local snapshot updated for the current user.
      const existing = this.lastPresenceStates[this.currentUserId];
      if (existing) {
        this.lastPresenceStates[this.currentUserId] = {
          ...existing,
          ...payload,
        } as PresenceState;
      }
    }
  }

  /**
   * Get last known presence snapshot.
   * Note: Only populated after `initializePresence()` has been called.
   */
  getPresenceSnapshot(): Record<string, PresenceState> {
    return { ...this.lastPresenceStates };
  }

  /**
   * Get last known presence for a specific user.
   */
  getPresenceForUser(userId: string): PresenceState | null {
    return this.lastPresenceStates[userId] ?? null;
  }

  /**
   * Send a message
   */
  async sendMessage(
    toUserId: string,
    content: string,
    media?: {
      url: string;
      type?: string;
      size?: number;
      mimeType?: string;
      duration?: number;
    }
  ): Promise<RealtimeMessage | null> {
    if (!isSupabaseConfigured || !supabase) {
      console.warn('[Realtime] Send message unavailable — Supabase not configured');
      return null;
    }

    if (!this.currentUserId) {
      throw new Error('User not initialized');
    }

    const message: Partial<RealtimeMessage> & Pick<RealtimeMessage, 'sender_id' | 'receiver_id'> = {
      sender_id: this.currentUserId,
      receiver_id: toUserId,
      content: content || null,
      // Let the database set created_at if it has a default; otherwise provide one.
      created_at: new Date().toISOString(),
      read_at: null,
      media_url: media?.url ?? null,
      media_type: media?.type ?? null,
      media_size: media?.size ?? null,
      media_mime_type: media?.mimeType ?? null,
      media_duration: media?.duration ?? null,
    };

    const { data, error } = await supabase
      .from('messages')
      .insert(message)
      .select()
      .single();

    if (error) {
      console.error('Error sending message:', error);
      return null;
    }

    return data as RealtimeMessage;
  }

  /**
   * Mark message as delivered
   */
  // The current `messages` table does not include delivery status fields.
  // Kept for backward compatibility with older callers.
  async markMessageDelivered(_messageId: string) {
    return;
  }

  /**
   * Mark message as read
   */
  async markMessageRead(messageId: string) {
    if (!supabase) return;
    await supabase
      .from('messages')
      .update({
        read_at: new Date().toISOString(),
      })
      .eq('id', messageId);
  }

  /**
   * Get conversation messages
   */
  async getConversationMessages(otherUserId: string): Promise<RealtimeMessage[]> {
    if (!isSupabaseConfigured || !supabase || !this.currentUserId) return [];

    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .or(
        `and(sender_id.eq.${this.currentUserId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${this.currentUserId})`
      )
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching messages:', error);
      return [];
    }

    return (data || []) as RealtimeMessage[];
  }

  /**
   * Initialize call signaling.
   *
   * Multiple callers (root incoming-call listener + per-call-screen) may call
   * this.  We keep a **single** Supabase Broadcast channel (`'calls'`) alive
   * and fan-out incoming signals to every registered handler.
   *
   * Returns a disposer function that removes just the handler added by this
   * call — the underlying channel stays open for the remaining handlers.
   */
  async initializeCallSignaling(
    userId: string,
    onSignal: (signal: CallSignal) => void
  ): Promise<(() => void) | null> {
    if (!isSupabaseConfigured || !supabase) {
      console.warn('[Realtime] Call signaling unavailable — Supabase not configured');
      return null;
    }

    this.currentUserId = userId;

    // Register the handler
    this._callSignalHandlers.push(onSignal);

    // If the broadcast channel already exists, nothing more to do — the new
    // handler will be called by the existing `.on('broadcast', ...)` listener.
    if (this.callChannel) {
      return () => {
        this._callSignalHandlers = this._callSignalHandlers.filter((h) => h !== onSignal);
      };
    }

    // First caller — create the shared channel.
    // IMPORTANT: Broadcast events are only delivered to subscribers of the
    // *same* channel name.  We use `'calls'` and filter by `to_user_id`.
    this.callChannel = supabase
      .channel('calls')
      .on('broadcast', { event: 'call-signal' }, ({ payload }) => {
        const signal = payload as CallSignal;
        if (signal?.to_user_id === userId) {
          // Fan-out to all registered handlers
          for (const handler of this._callSignalHandlers) {
            try {
              handler(signal);
            } catch (err) {
              logger.warn('[Realtime] Call signal handler threw:', err);
            }
          }
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }
      })
      .subscribe();

    return () => {
      this._callSignalHandlers = this._callSignalHandlers.filter((h) => h !== onSignal);
    };
  }

  /**
   * Send call signal (WebRTC signaling).
   *
   * Lazily ensures the broadcast channel exists so callers like `rejectCall()`
   * don't crash if they fire before any call screen has mounted.
   */
  async sendCallSignal(signal: CallSignal) {
    if (!isSupabaseConfigured || !supabase) {
      logger.warn('[Realtime] Cannot send call signal — Supabase not configured');
      return;
    }

    // Lazily create the channel if it doesn't exist yet.
    if (!this.callChannel) {
      this.callChannel = supabase
        .channel('calls')
        .subscribe();
    }

    await this.callChannel.send({
      type: 'broadcast',
      event: 'call-signal',
      payload: signal,
    });
  }

  /**
   * Cleanup channels
   */
  async cleanup() {
    if (!supabase) {
      this.currentUserId = null;
      this._callSignalHandlers = [];
      return;
    }

    if (this.messageChannel) {
      await supabase.removeChannel(this.messageChannel);
      this.messageChannel = null;
    }

    if (this.presenceChannel) {
      await supabase.removeChannel(this.presenceChannel);
      this.presenceChannel = null;
    }

    if (this.callChannel) {
      await supabase.removeChannel(this.callChannel);
      this.callChannel = null;
    }

    // Clean up typing channels
    for (const [, channel] of this._typingChannels) {
      await supabase.removeChannel(channel);
    }
    this._typingChannels.clear();

    this._callSignalHandlers = [];
    this.currentUserId = null;
  }

  /**
   * Subscribe to typing indicators.
   *
   * Re-uses an existing channel for the same conversationId so that
   * `sendTypingStatus` and the subscription share the same instance.
   */
  async subscribeToTyping(
    conversationId: string,
    onTyping: (userId: string, isTyping: boolean) => void
  ) {
    if (!supabase) return null;

    const key = `typing:${conversationId}`;

    // Reuse existing channel if already subscribed
    if (this._typingChannels.has(key)) {
      return this._typingChannels.get(key)!;
    }

    const channel = supabase.channel(key);

    channel
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        onTyping(payload.user_id, payload.is_typing);
      })
      .subscribe();

    this._typingChannels.set(key, channel);
    return channel;
  }

  /**
   * Broadcast typing status.
   *
   * Reuses the channel created by `subscribeToTyping` so the broadcast
   * actually reaches the same Supabase Realtime topic.
   */
  async sendTypingStatus(conversationId: string, isTyping: boolean) {
    if (!this.currentUserId || !supabase) return;

    const key = `typing:${conversationId}`;
    let channel = this._typingChannels.get(key);

    // If no subscription exists yet, create and subscribe so the send works.
    if (!channel) {
      channel = supabase.channel(key).subscribe();
      this._typingChannels.set(key, channel);
    }

    await channel.send({
      type: 'broadcast',
      event: 'typing',
      payload: {
        user_id: this.currentUserId,
        is_typing: isTyping,
      },
    });
  }
}

export const realtimeService = new RealtimeService();
