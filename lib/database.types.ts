export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      _heartbeat: {
        Row: {
          count: number | null
          id: string
          updated_at: string | null
        }
        Insert: {
          count?: number | null
          id?: string
          updated_at?: string | null
        }
        Update: {
          count?: number | null
          id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      calls: {
        Row: {
          call_type: string
          caller_id: string
          callee_id: string
          duration: number | null
          ended_at: string | null
          id: string
          quality_metrics: Json | null
          started_at: string | null
          status: string | null
        }
        Insert: {
          call_type: string
          caller_id: string
          callee_id: string
          duration?: number | null
          ended_at?: string | null
          id?: string
          quality_metrics?: Json | null
          started_at?: string | null
          status?: string | null
        }
        Update: {
          call_type?: string
          caller_id?: string
          callee_id?: string
          duration?: number | null
          ended_at?: string | null
          id?: string
          quality_metrics?: Json | null
          started_at?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calls_caller_id_fkey"
            columns: ["caller_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calls_callee_id_fkey"
            columns: ["callee_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      sip_call_records: {
        Row: {
          id: string
          user_id: string | null
          direction: string
          remote_uri: string
          call_type: string
          status: string
          started_at: string | null
          connected_at: string | null
          ended_at: string | null
          duration_seconds: number | null
          failure_reason: string | null
          quality_metrics: Json | null
        }
        Insert: {
          id?: string
          user_id?: string | null
          direction: string
          remote_uri: string
          call_type: string
          status: string
          started_at?: string | null
          connected_at?: string | null
          ended_at?: string | null
          duration_seconds?: number | null
          failure_reason?: string | null
          quality_metrics?: Json | null
        }
        Update: {
          id?: string
          user_id?: string | null
          direction?: string
          remote_uri?: string
          call_type?: string
          status?: string
          started_at?: string | null
          connected_at?: string | null
          ended_at?: string | null
          duration_seconds?: number | null
          failure_reason?: string | null
          quality_metrics?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "sip_call_records_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      devices: {
        Row: {
          apns_token: string | null
          app_version: string | null
          created_at: string | null
          device_id: string
          device_model: string | null
          expo_push_token: string | null
          fcm_token: string | null
          id: string
          last_seen: string | null
          platform: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          apns_token?: string | null
          app_version?: string | null
          created_at?: string | null
          device_id: string
          device_model?: string | null
          expo_push_token?: string | null
          fcm_token?: string | null
          id?: string
          last_seen?: string | null
          platform: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          apns_token?: string | null
          app_version?: string | null
          created_at?: string | null
          device_id?: string
          device_model?: string | null
          expo_push_token?: string | null
          fcm_token?: string | null
          id?: string
          last_seen?: string | null
          platform?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      feed_items: {
        Row: {
          content: string
          created_at: string | null
          id: string
          likes_count: number | null
          media_url: string | null
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          likes_count?: number | null
          media_url?: string | null
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          likes_count?: number | null
          media_url?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      handle_history: {
        Row: {
          changed_at: string | null
          id: string
          new_handle: string
          old_handle: string | null
          reason: string | null
          user_id: string
        }
        Insert: {
          changed_at?: string | null
          id?: string
          new_handle: string
          old_handle?: string | null
          reason?: string | null
          user_id: string
        }
        Update: {
          changed_at?: string | null
          id?: string
          new_handle?: string
          old_handle?: string | null
          reason?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "handle_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      handle_reservations: {
        Row: {
          expires_at: string
          handle: string
          id: string
          reserved_at: string | null
          user_id: string | null
        }
        Insert: {
          expires_at: string
          handle: string
          id?: string
          reserved_at?: string | null
          user_id?: string | null
        }
        Update: {
          expires_at?: string
          handle?: string
          id?: string
          reserved_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "handle_reservations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      messages: {
        Row: {
          content: string | null
          created_at: string | null
          id: string
          media_duration: number | null
          media_mime_type: string | null
          media_size: number | null
          media_type: string | null
          media_url: string | null
          read_at: string | null
          receiver_id: string
          sender_id: string
        }
        Insert: {
          content?: string | null
          created_at?: string | null
          id?: string
          media_duration?: number | null
          media_mime_type?: string | null
          media_size?: number | null
          media_type?: string | null
          media_url?: string | null
          read_at?: string | null
          receiver_id: string
          sender_id: string
        }
        Update: {
          content?: string | null
          created_at?: string | null
          id?: string
          media_duration?: number | null
          media_mime_type?: string | null
          media_size?: number | null
          media_type?: string | null
          media_url?: string | null
          read_at?: string | null
          receiver_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      pings: {
        Row: {
          created_at: string | null
          from_user_id: string
          id: string
          message: string
          read_at: string | null
          to_user_id: string
        }
        Insert: {
          created_at?: string | null
          from_user_id: string
          id?: string
          message: string
          read_at?: string | null
          to_user_id: string
        }
        Update: {
          created_at?: string | null
          from_user_id?: string
          id?: string
          message?: string
          read_at?: string | null
          to_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pings_from_user_id_fkey"
            columns: ["from_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pings_to_user_id_fkey"
            columns: ["to_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      service_connections: {
        Row: {
          connected_at: string | null
          id: string
          last_sync: string | null
          service_identifier: string
          service_name: string
          service_type: string
          status: string | null
          user_id: string
        }
        Insert: {
          connected_at?: string | null
          id?: string
          last_sync?: string | null
          service_identifier: string
          service_name: string
          service_type: string
          status?: string | null
          user_id: string
        }
        Update: {
          connected_at?: string | null
          id?: string
          last_sync?: string | null
          service_identifier?: string
          service_name?: string
          service_type?: string
          status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_connections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      mailbox: {
        Row: { id: string; user_id: string; direction: string; from_address: string; from_name: string | null; to_address: string; to_name: string | null; subject: string; body_text: string | null; body_html: string | null; thread_id: string | null; in_reply_to: string | null; read_at: string | null; starred: boolean; archived: boolean; provider_id: string | null; sent_at: string; created_at: string }
        Insert: { id?: string; user_id: string; direction?: string; from_address: string; from_name?: string | null; to_address: string; to_name?: string | null; subject?: string; body_text?: string | null; body_html?: string | null; thread_id?: string | null; in_reply_to?: string | null; read_at?: string | null; starred?: boolean; archived?: boolean; provider_id?: string | null; sent_at?: string; created_at?: string }
        Update: { id?: string; user_id?: string; direction?: string; from_address?: string; from_name?: string | null; to_address?: string; to_name?: string | null; subject?: string; body_text?: string | null; body_html?: string | null; thread_id?: string | null; in_reply_to?: string | null; read_at?: string | null; starred?: boolean; archived?: boolean; provider_id?: string | null; sent_at?: string; created_at?: string }
        Relationships: [{ foreignKeyName: "mailbox_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "users"; referencedColumns: ["id"] }]
      }
      users: {
        Row: {
          avatar_url: string | null
          bio: string | null
          biometric_enabled: boolean | null
          created_at: string | null
          email: string | null
          email_alias: string | null
          full_name: string
          ghost_mode: boolean | null
          handle: string
          handle_changed_at: string | null
          id: string
          phone: string | null
          ping_level: string | null
          qr_background_url: string | null
          sip_uri: string | null
          updated_at: string | null
          verified: boolean | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          biometric_enabled?: boolean | null
          created_at?: string | null
          email?: string | null
          email_alias?: string | null
          full_name: string
          ghost_mode?: boolean | null
          handle: string
          handle_changed_at?: string | null
          id?: string
          phone?: string | null
          ping_level?: string | null
          qr_background_url?: string | null
          sip_uri?: string | null
          updated_at?: string | null
          verified?: boolean | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          biometric_enabled?: boolean | null
          created_at?: string | null
          email?: string | null
          email_alias?: string | null
          full_name?: string
          ghost_mode?: boolean | null
          handle?: string
          handle_changed_at?: string | null
          id?: string
          phone?: string | null
          ping_level?: string | null
          qr_background_url?: string | null
          sip_uri?: string | null
          updated_at?: string | null
          verified?: boolean | null
        }
        Relationships: []
      }
      posts: {
        Row: {
          comments_count: number | null
          content: string
          created_at: string | null
          handle: string
          hashtags: string[] | null
          id: string
          likes_count: number | null
          media_url: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          comments_count?: number | null
          content: string
          created_at?: string | null
          handle: string
          hashtags?: string[] | null
          id?: string
          likes_count?: number | null
          media_url?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          comments_count?: number | null
          content?: string
          created_at?: string | null
          handle?: string
          hashtags?: string[] | null
          id?: string
          likes_count?: number | null
          media_url?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          full_name: string | null
          handle: string
          id: string
          persona: string | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          full_name?: string | null
          handle: string
          id: string
          persona?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          full_name?: string | null
          handle?: string
          id?: string
          persona?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      routing_rules: {
        Row: {
          action: string
          action_params: Json | null
          conditions: Json
          created_at: string | null
          enabled: boolean | null
          id: string
          priority: number | null
          rule_name: string
          rule_type: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          action: string
          action_params?: Json | null
          conditions: Json
          created_at?: string | null
          enabled?: boolean | null
          id?: string
          priority?: number | null
          rule_name: string
          rule_type: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          action?: string
          action_params?: Json | null
          conditions?: Json
          created_at?: string | null
          enabled?: boolean | null
          id?: string
          priority?: number | null
          rule_name?: string
          rule_type?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      cleanup_expired_reservations: {
        Args: Record<string, never>
        Returns: undefined
      }
      is_handle_available: {
        Args: {
          check_handle: string
        }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
