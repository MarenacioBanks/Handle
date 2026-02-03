export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          handle: string;
          full_name: string;
          avatar_url: string | null;
          qr_background_url: string | null;
          verified: boolean;
          ghost_mode: boolean;
          ping_level: 'all' | 'connections' | 'priority';
          biometric_enabled: boolean;
          created_at: string;
        };
        Insert: {
          id: string;
          handle: string;
          full_name: string;
          avatar_url?: string | null;
          qr_background_url?: string | null;
          verified?: boolean;
          ghost_mode?: boolean;
          ping_level?: 'all' | 'connections' | 'priority';
          biometric_enabled?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          handle?: string;
          full_name?: string;
          avatar_url?: string | null;
          qr_background_url?: string | null;
          verified?: boolean;
          ghost_mode?: boolean;
          ping_level?: 'all' | 'connections' | 'priority';
          biometric_enabled?: boolean;
          created_at?: string;
        };
      };
      messages: {
        Row: {
          id: string;
          sender_id: string;
          receiver_id: string;
          content: string;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          sender_id: string;
          receiver_id: string;
          content: string;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          sender_id?: string;
          receiver_id?: string;
          content?: string;
          read_at?: string | null;
          created_at?: string;
        };
      };
      pings: {
        Row: {
          id: string;
          from_user_id: string;
          to_user_id: string;
          message: string;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          from_user_id: string;
          to_user_id: string;
          message: string;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          from_user_id?: string;
          to_user_id?: string;
          message?: string;
          read_at?: string | null;
          created_at?: string;
        };
      };
      service_connections: {
        Row: {
          id: string;
          user_id: string;
          service_type: 'email' | 'social_media';
          service_name: string;
          service_identifier: string;
          status: 'active' | 'needs_reauth' | 'disconnected';
          last_sync: string | null;
          connected_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          service_type: 'email' | 'social_media';
          service_name: string;
          service_identifier: string;
          status?: 'active' | 'needs_reauth' | 'disconnected';
          last_sync?: string | null;
          connected_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          service_type?: 'email' | 'social_media';
          service_name?: string;
          service_identifier?: string;
          status?: 'active' | 'needs_reauth' | 'disconnected';
          last_sync?: string | null;
          connected_at?: string;
        };
      };
      feed_items: {
        Row: {
          id: string;
          user_id: string;
          content: string;
          media_url: string | null;
          likes_count: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          content: string;
          media_url?: string | null;
          likes_count?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          content?: string;
          media_url?: string | null;
          likes_count?: number;
          created_at?: string;
        };
      };
    };
  };
}
