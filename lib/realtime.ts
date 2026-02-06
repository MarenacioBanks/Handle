import { supabase, isSupabaseConfigured } from './supabase';
import { RealtimeChannel } from '@supabase/supabase-js';
import * as Haptics from 'expo-haptics';

export type PresenceStatus = 'available' | 'ghost' | 'in-mission' | 'offline';
export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read';

export interface RealtimeMessage {
  id: string;
  from_user_id: string;
  to_user_id: string;
  from_handle: string;
  to_handle: string;
  content: string;
  type: 'text' | 'voice' | 'image' | 'file';
  status: MessageStatus;
  media_uri?: string;
  voice_duration?: number;
  created_at: string;
  read_at?: string;
  delivered_at?: string;
}

export interface PresenceState {
  user_id: string;
  handle: string;
  status: PresenceStatus;
  last_seen: string;
  persona: 'personal' | 'business' | 'ghost';
}

export interface CallSignal {
  type: 'offer' | 'answer' | 'ice-candidate' | 'hangup';
  from_user_id: string;
  to_user_id: string;
  from_handle: string;
  to_handle: string;
  call_type: 'voice' | 'video';
  sdp?: string;
  candidate?: any;
}

class RealtimeService {
  private messageChannel: RealtimeChannel | null = null;
  private presenceChannel: RealtimeChannel | null = null;
  private callChannel: RealtimeChannel | null = null;
  private currentUserId: string | null = null;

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
          filter: `to_user_id=eq.${userId}`,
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
          filter: `to_user_id=eq.${userId}`,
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
        if (state) {
          const formattedState: Record<string, PresenceState> = {};
          Object.keys(state).forEach((key) => {
            const userStates = state[key];
            if (userStates && userStates.length > 0) {
              // Type assertion is safe here as we control the tracked data structure
              formattedState[key] = userStates[0] as unknown as PresenceState;
            }
          });
          onPresenceChange(formattedState);
        }
      })
      .on('presence', { event: 'join' }, ({ key, newPresences }) => {
        console.log('User joined:', key, newPresences);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      })
      .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
        console.log('User left:', key, leftPresences);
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
      await this.presenceChannel.track({
        status,
        last_seen: new Date().toISOString(),
      });
    }
  }

  /**
   * Send a message
   */
  async sendMessage(
    toUserId: string,
    toHandle: string,
    content: string,
    type: 'text' | 'voice' | 'image' | 'file' = 'text',
    mediaUri?: string,
    voiceDuration?: number
  ): Promise<RealtimeMessage | null> {
    if (!isSupabaseConfigured || !supabase) {
      console.warn('[Realtime] Send message unavailable — Supabase not configured');
      return null;
    }

    if (!this.currentUserId) {
      throw new Error('User not initialized');
    }

    const { data: userData } = await supabase.auth.getUser();
    const fromHandle = userData?.user?.user_metadata?.handle || '@user';

    const message = {
      from_user_id: this.currentUserId,
      to_user_id: toUserId,
      from_handle: fromHandle,
      to_handle: toHandle,
      content,
      type,
      status: 'sent' as MessageStatus,
      media_uri: mediaUri,
      voice_duration: voiceDuration,
      created_at: new Date().toISOString(),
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
  async markMessageDelivered(messageId: string) {
    if (!supabase) return;
    await supabase
      .from('messages')
      .update({
        status: 'delivered',
        delivered_at: new Date().toISOString(),
      })
      .eq('id', messageId);
  }

  /**
   * Mark message as read
   */
  async markMessageRead(messageId: string) {
    if (!supabase) return;
    await supabase
      .from('messages')
      .update({
        status: 'read',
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
        `and(from_user_id.eq.${this.currentUserId},to_user_id.eq.${otherUserId}),and(from_user_id.eq.${otherUserId},to_user_id.eq.${this.currentUserId})`
      )
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching messages:', error);
      return [];
    }

    return (data || []) as RealtimeMessage[];
  }

  /**
   * Initialize call signaling
   */
  async initializeCallSignaling(
    userId: string,
    onSignal: (signal: CallSignal) => void
  ) {
    if (!isSupabaseConfigured || !supabase) {
      console.warn('[Realtime] Call signaling unavailable — Supabase not configured');
      return null;
    }

    this.currentUserId = userId;

    this.callChannel = supabase
      .channel(`calls:${userId}`)
      .on('broadcast', { event: 'call-signal' }, ({ payload }) => {
        if (payload.to_user_id === userId) {
          onSignal(payload as CallSignal);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }
      })
      .subscribe();

    return this.callChannel;
  }

  /**
   * Send call signal (WebRTC signaling)
   */
  async sendCallSignal(signal: CallSignal) {
    if (!this.callChannel) {
      throw new Error('Call channel not initialized');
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

    this.currentUserId = null;
  }

  /**
   * Subscribe to typing indicators
   */
  async subscribeToTyping(
    conversationId: string,
    onTyping: (userId: string, isTyping: boolean) => void
  ) {
    if (!supabase) return null;

    const channel = supabase.channel(`typing:${conversationId}`);

    channel
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        onTyping(payload.user_id, payload.is_typing);
      })
      .subscribe();

    return channel;
  }

  /**
   * Broadcast typing status
   */
  async sendTypingStatus(conversationId: string, isTyping: boolean) {
    if (!this.currentUserId || !supabase) return;

    const channel = supabase.channel(`typing:${conversationId}`);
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
