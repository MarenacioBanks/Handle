-- Complete Schema Repair Migration
-- Recreates all core tables that are missing from remote database
-- This fixes the schema after remote was reset

BEGIN;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- USERS TABLE (primary user table)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  handle TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  bio TEXT,
  avatar_url TEXT,
  qr_background_url TEXT,
  verified BOOLEAN DEFAULT false,
  ghost_mode BOOLEAN DEFAULT false,
  ping_level TEXT DEFAULT 'all' CHECK (ping_level IN ('all', 'connections', 'priority')),
  biometric_enabled BOOLEAN DEFAULT false,
  handle_changed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add unique constraint on handle (case-insensitive)
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_handle_unique ON users (LOWER(handle));

-- Add index for handle searches
CREATE INDEX IF NOT EXISTS idx_users_handle_search ON users (handle text_pattern_ops);

-- Add check constraint for handle format
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_handle_format_check;
ALTER TABLE users ADD CONSTRAINT users_handle_format_check CHECK (handle ~ '^[a-z0-9_]{3,20}$');

-- Add check constraint: handle cannot start with number
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_handle_no_leading_number_check;
ALTER TABLE users ADD CONSTRAINT users_handle_no_leading_number_check CHECK (handle !~ '^\d');

-- ============================================================================
-- MESSAGES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT,
  read_at TIMESTAMP WITH TIME ZONE,
  media_url TEXT,
  media_type TEXT CHECK (media_type IN ('image', 'voice', 'video', 'file')),
  media_size INTEGER,
  media_mime_type TEXT,
  media_duration INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Backward/forward compatibility: some earlier schemas used from_user_id/to_user_id.
-- If the table already exists with those columns, add sender_id/receiver_id and backfill.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'from_user_id'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'sender_id'
  ) THEN
    ALTER TABLE public.messages ADD COLUMN sender_id uuid;
    UPDATE public.messages SET sender_id = from_user_id WHERE sender_id IS NULL;
    ALTER TABLE public.messages ALTER COLUMN sender_id SET NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'to_user_id'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'receiver_id'
  ) THEN
    ALTER TABLE public.messages ADD COLUMN receiver_id uuid;
    UPDATE public.messages SET receiver_id = to_user_id WHERE receiver_id IS NULL;
    ALTER TABLE public.messages ALTER COLUMN receiver_id SET NOT NULL;
  END IF;
END $$;

-- Add indexes for messages (only if the column exists)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'sender_id'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON public.messages(sender_id);
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'receiver_id'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_messages_receiver_id ON public.messages(receiver_id);
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'created_at'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_messages_created_at ON public.messages(created_at DESC);
  END IF;
END $$;

-- ============================================================================
-- PINGS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.pings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  read_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for pings
CREATE INDEX IF NOT EXISTS idx_pings_from_user ON pings(from_user_id);
CREATE INDEX IF NOT EXISTS idx_pings_to_user ON pings(to_user_id);

-- ============================================================================
-- SERVICE CONNECTIONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.service_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  service_type TEXT NOT NULL CHECK (service_type IN ('email', 'social_media')),
  service_name TEXT NOT NULL,
  service_identifier TEXT NOT NULL,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'needs_reauth', 'disconnected')),
  last_sync TIMESTAMP WITH TIME ZONE,
  connected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================================================
-- FEED ITEMS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.feed_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  media_url TEXT,
  likes_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for feed items
CREATE INDEX IF NOT EXISTS idx_feed_items_user_id ON feed_items(user_id);
CREATE INDEX IF NOT EXISTS idx_feed_items_created_at ON feed_items(created_at DESC);

-- ============================================================================
-- CALLS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  caller_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  callee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  call_type TEXT NOT NULL CHECK (call_type IN ('voice', 'video')),
  status TEXT DEFAULT 'initiating' CHECK (status IN ('initiating', 'ringing', 'connected', 'ended', 'missed', 'rejected')),
  started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ended_at TIMESTAMP WITH TIME ZONE,
  duration INTEGER,
  quality_metrics JSONB
);

-- Add indexes for calls
CREATE INDEX IF NOT EXISTS idx_calls_caller_id ON calls(caller_id);
CREATE INDEX IF NOT EXISTS idx_calls_callee_id ON calls(callee_id);
CREATE INDEX IF NOT EXISTS idx_calls_started_at ON calls(started_at DESC);

-- ============================================================================
-- HANDLE HISTORY TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.handle_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  old_handle TEXT,
  new_handle TEXT NOT NULL,
  changed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  reason TEXT
);

-- Add index for handle history
CREATE INDEX IF NOT EXISTS idx_handle_history_user_id ON handle_history(user_id, changed_at DESC);

-- ============================================================================
-- HANDLE RESERVATIONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.handle_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  handle TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  reserved_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Add index for reservation cleanup
CREATE INDEX IF NOT EXISTS idx_handle_reservations_expires_at ON handle_reservations(expires_at);

-- ============================================================================
-- SIP CALL RECORDS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.sip_call_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  direction TEXT NOT NULL CHECK (direction IN ('outbound','inbound')),
  remote_uri TEXT NOT NULL,
  call_type TEXT NOT NULL CHECK (call_type IN ('voice','video')),
  status TEXT NOT NULL CHECK (status IN ('initiating','ringing','active','ended','missed','rejected','failed')),
  started_at TIMESTAMPTZ DEFAULT NOW(),
  connected_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  duration_seconds INTEGER,
  failure_reason TEXT,
  quality_metrics JSONB
);

CREATE INDEX IF NOT EXISTS idx_sip_call_records_user_id ON public.sip_call_records(user_id);
CREATE INDEX IF NOT EXISTS idx_sip_call_records_started_at ON public.sip_call_records(started_at DESC);

-- ============================================================================
-- DEVICES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('ios','android','web','unknown')),
  expo_push_token TEXT,
  fcm_token TEXT,
  apns_token TEXT,
  app_version TEXT,
  device_model TEXT,
  last_seen TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, device_id)
);

CREATE INDEX IF NOT EXISTS idx_devices_user_id ON public.devices(user_id);
CREATE INDEX IF NOT EXISTS idx_devices_last_seen ON public.devices(last_seen DESC);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

-- Function to log handle changes
CREATE OR REPLACE FUNCTION log_handle_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.handle IS DISTINCT FROM NEW.handle THEN
    INSERT INTO handle_history (user_id, old_handle, new_handle)
    VALUES (NEW.id, OLD.handle, NEW.handle);
    NEW.handle_changed_at = NOW();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to cleanup expired reservations
CREATE OR REPLACE FUNCTION public.cleanup_expired_reservations()
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.handle_reservations
  WHERE expires_at < NOW();
END;
$$;

-- Function to check handle availability
CREATE OR REPLACE FUNCTION public.is_handle_available(check_handle TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  handle_exists BOOLEAN;
  reservation_exists BOOLEAN;
BEGIN
  SELECT EXISTS(
    SELECT 1 FROM public.users WHERE LOWER(handle) = LOWER(check_handle)
  ) INTO handle_exists;
  
  IF handle_exists THEN
    RETURN FALSE;
  END IF;
  
  SELECT EXISTS(
    SELECT 1 FROM public.handle_reservations 
    WHERE LOWER(handle) = LOWER(check_handle) 
    AND expires_at > NOW()
  ) INTO reservation_exists;
  
  RETURN NOT reservation_exists;
END;
$$;

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Alternate parameter name overload
CREATE OR REPLACE FUNCTION public.is_handle_available(handle TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_handle_available(check_handle := handle);
$$;

-- jsonb wrapper overload
CREATE OR REPLACE FUNCTION public.is_handle_available(args jsonb)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  h TEXT;
BEGIN
  h := COALESCE(args->>'check_handle', args->>'handle');
  IF h IS NULL OR LENGTH(TRIM(h)) = 0 THEN
    RAISE EXCEPTION 'is_handle_available requires check_handle or handle';
  END IF;
  -- Call text overload positionally so it works regardless of that function's parameter name
  RETURN public.is_handle_available(h);
END;
$$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Trigger for handle changes
DROP TRIGGER IF EXISTS trigger_log_handle_change ON users;
CREATE TRIGGER trigger_log_handle_change
  BEFORE UPDATE OF handle ON users
  FOR EACH ROW
  EXECUTE FUNCTION log_handle_change();

-- Trigger for updated_at
DROP TRIGGER IF EXISTS trigger_users_updated_at ON users;
CREATE TRIGGER trigger_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Trigger for devices
DROP TRIGGER IF EXISTS trigger_devices_updated_at ON public.devices;
CREATE TRIGGER trigger_devices_updated_at
  BEFORE UPDATE ON public.devices
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE pings ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE feed_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE handle_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE handle_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE sip_call_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE devices ENABLE ROW LEVEL SECURITY;

-- Users policies
DROP POLICY IF EXISTS "Users can view all profiles" ON users;
CREATE POLICY "Users can view all profiles"
ON users FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users can update own profile" ON users;
CREATE POLICY "Users can update own profile"
ON users FOR UPDATE TO authenticated USING (id = auth.uid());

DROP POLICY IF EXISTS "Users can insert their own profile" ON users;
CREATE POLICY "Users can insert their own profile"
ON users FOR INSERT TO authenticated WITH CHECK (id = auth.uid());

-- Messages policies
DROP POLICY IF EXISTS "Users can view their messages" ON messages;
CREATE POLICY "Users can view their messages"
ON messages FOR SELECT TO authenticated
USING (sender_id = auth.uid() OR receiver_id = auth.uid());

DROP POLICY IF EXISTS "Users can send messages" ON messages;
CREATE POLICY "Users can send messages"
ON messages FOR INSERT TO authenticated
WITH CHECK (sender_id = auth.uid());

-- Pings policies
DROP POLICY IF EXISTS "Users can view their pings" ON pings;
CREATE POLICY "Users can view their pings"
ON pings FOR SELECT TO authenticated
USING (from_user_id = auth.uid() OR to_user_id = auth.uid());

DROP POLICY IF EXISTS "Users can send pings" ON pings;
CREATE POLICY "Users can send pings"
ON pings FOR INSERT TO authenticated
WITH CHECK (from_user_id = auth.uid());

-- Service connections policies
DROP POLICY IF EXISTS "Users can manage own connections" ON service_connections;
CREATE POLICY "Users can manage own connections"
ON service_connections FOR ALL TO authenticated
USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Feed items policies
DROP POLICY IF EXISTS "Users can view all feed items" ON feed_items;
CREATE POLICY "Users can view all feed items"
ON feed_items FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users can manage own feed items" ON feed_items;
CREATE POLICY "Users can manage own feed items"
ON feed_items FOR ALL TO authenticated
USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Handle history policies
DROP POLICY IF EXISTS "Users can view own handle history" ON handle_history;
CREATE POLICY "Users can view own handle history"
ON handle_history FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- Handle reservations policies
DROP POLICY IF EXISTS "Users can view own reservations" ON handle_reservations;
CREATE POLICY "Users can view own reservations"
ON handle_reservations FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can create own reservations" ON handle_reservations;
CREATE POLICY "Users can create own reservations"
ON handle_reservations FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can delete own reservations" ON handle_reservations;
CREATE POLICY "Users can delete own reservations"
ON handle_reservations FOR DELETE TO authenticated
USING (user_id = auth.uid());

-- Calls policies
DROP POLICY IF EXISTS "Users can view their calls" ON calls;
CREATE POLICY "Users can view their calls"
ON calls FOR SELECT TO authenticated
USING (caller_id = auth.uid() OR callee_id = auth.uid());

DROP POLICY IF EXISTS "Users can initiate calls" ON calls;
CREATE POLICY "Users can initiate calls"
ON calls FOR INSERT TO authenticated
WITH CHECK (caller_id = auth.uid());

-- SIP call records policies
DROP POLICY IF EXISTS "Users can manage own sip call records" ON sip_call_records;
CREATE POLICY "Users can manage own sip call records"
ON sip_call_records FOR ALL TO authenticated
USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Devices policies
DROP POLICY IF EXISTS "Users can view own devices" ON devices;
CREATE POLICY "Users can view own devices"
ON devices FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can upsert own devices" ON devices;
CREATE POLICY "Users can upsert own devices"
ON devices FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update own devices" ON devices;
CREATE POLICY "Users can update own devices"
ON devices FOR UPDATE TO authenticated
USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can delete own devices" ON devices;
CREATE POLICY "Users can delete own devices"
ON devices FOR DELETE TO authenticated
USING (user_id = auth.uid());

-- ============================================================================
-- STORAGE
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'chat-media',
  'chat-media',
  false,
  52428800,
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp', 
        'audio/m4a', 'audio/mp3', 'audio/wav', 'audio/mpeg',
        'video/mp4', 'video/quicktime', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

-- Storage policies
DROP POLICY IF EXISTS "Users can upload to their own folder" ON storage.objects;
CREATE POLICY "Users can upload to their own folder"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'chat-media' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can read their own files" ON storage.objects;
CREATE POLICY "Users can read their own files"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'chat-media' AND (
    (storage.foldername(name))[1] = auth.uid()::text OR
    EXISTS (
      SELECT 1 FROM messages
      WHERE media_url LIKE '%' || name || '%'
      AND (sender_id = auth.uid() OR receiver_id = auth.uid())
    )
  )
);

DROP POLICY IF EXISTS "Users can delete their own files" ON storage.objects;
CREATE POLICY "Users can delete their own files"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'chat-media' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================================
-- GRANTS
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_handle_available(TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.is_handle_available(JSONB) TO anon, authenticated;

COMMIT;

