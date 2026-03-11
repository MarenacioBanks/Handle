-- Complete Mission Control Database Schema
-- Consolidated schema with all features: messaging, media, handles, calls, etc.

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_cron";

-- ============================================================================
-- USERS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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

-- Add index for handle_changed_at
CREATE INDEX IF NOT EXISTS idx_users_handle_changed_at ON users (handle_changed_at);

-- Add check constraint for handle format
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_handle_format_check;
ALTER TABLE users ADD CONSTRAINT users_handle_format_check CHECK (handle ~ '^[a-z0-9_]{3,20}$');

-- Add check constraint: handle cannot start with number
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_handle_no_leading_number_check;
ALTER TABLE users ADD CONSTRAINT users_handle_no_leading_number_check CHECK (handle !~ '^\d');

-- Add check constraint: no consecutive underscores
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_handle_no_consecutive_underscores_check;
ALTER TABLE users ADD CONSTRAINT users_handle_no_consecutive_underscores_check CHECK (handle !~ '__');

-- Add check constraint: no leading/trailing underscores
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_handle_no_edge_underscores_check;
ALTER TABLE users ADD CONSTRAINT users_handle_no_edge_underscores_check CHECK (handle !~ '^_|_$');

-- ============================================================================
-- MESSAGES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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

-- Add constraint: either content or media_url must be present
ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_content_or_media_check;
ALTER TABLE messages ADD CONSTRAINT messages_content_or_media_check 
CHECK (content IS NOT NULL OR media_url IS NOT NULL);

-- Add indexes for messages
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver_id ON messages(receiver_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_media_type ON messages(media_type) WHERE media_type IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(sender_id, receiver_id, created_at DESC);

-- ============================================================================
-- PINGS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.pings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  from_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  read_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for pings
CREATE INDEX IF NOT EXISTS idx_pings_from_user ON pings(from_user_id);
CREATE INDEX IF NOT EXISTS idx_pings_to_user ON pings(to_user_id);
CREATE INDEX IF NOT EXISTS idx_pings_created_at ON pings(created_at DESC);

-- ============================================================================
-- SERVICE CONNECTIONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.service_connections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  service_type TEXT NOT NULL CHECK (service_type IN ('email', 'social_media')),
  service_name TEXT NOT NULL,
  service_identifier TEXT NOT NULL,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'needs_reauth', 'disconnected')),
  last_sync TIMESTAMP WITH TIME ZONE,
  connected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for service connections
CREATE INDEX IF NOT EXISTS idx_service_connections_user_id ON service_connections(user_id);

-- ============================================================================
-- FEED ITEMS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.feed_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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
-- HANDLE HISTORY TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.handle_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  handle TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  reserved_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Add index for reservation cleanup
CREATE INDEX IF NOT EXISTS idx_handle_reservations_expires_at ON handle_reservations(expires_at);

-- ============================================================================
-- CALLS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.calls (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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
CREATE INDEX IF NOT EXISTS idx_calls_status ON calls(status);
CREATE INDEX IF NOT EXISTS idx_calls_started_at ON calls(started_at DESC);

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
RETURNS BOOLEAN AS $$
DECLARE
  handle_exists BOOLEAN;
  reservation_exists BOOLEAN;
BEGIN
  SELECT EXISTS(
    SELECT 1 FROM users WHERE LOWER(handle) = LOWER(check_handle)
  ) INTO handle_exists;
  
  IF handle_exists THEN
    RETURN FALSE;
  END IF;
  
  SELECT EXISTS(
    SELECT 1 FROM handle_reservations 
    WHERE LOWER(handle) = LOWER(check_handle) 
    AND expires_at > NOW()
  ) INTO reservation_exists;
  
  RETURN NOT reservation_exists;
END;
$$ LANGUAGE plpgsql;

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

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

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE pings ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE feed_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE handle_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE handle_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE calls ENABLE ROW LEVEL SECURITY;

-- Users policies
DROP POLICY IF EXISTS "Users can view all profiles" ON users;
CREATE POLICY "Users can view all profiles"
ON users FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "Users can update own profile" ON users;
CREATE POLICY "Users can update own profile"
ON users FOR UPDATE
TO authenticated
USING (id = auth.uid());

DROP POLICY IF EXISTS "Users can insert their own profile" ON users;
CREATE POLICY "Users can insert their own profile"
ON users FOR INSERT
TO authenticated
WITH CHECK (id = auth.uid());

-- Messages policies
DROP POLICY IF EXISTS "Users can view their messages" ON messages;
CREATE POLICY "Users can view their messages"
ON messages FOR SELECT
TO authenticated
USING (sender_id = auth.uid() OR receiver_id = auth.uid());

DROP POLICY IF EXISTS "Users can send messages" ON messages;
CREATE POLICY "Users can send messages"
ON messages FOR INSERT
TO authenticated
WITH CHECK (sender_id = auth.uid());

DROP POLICY IF EXISTS "Users can update their received messages" ON messages;
CREATE POLICY "Users can update their received messages"
ON messages FOR UPDATE
TO authenticated
USING (receiver_id = auth.uid());

-- Pings policies
DROP POLICY IF EXISTS "Users can view their pings" ON pings;
CREATE POLICY "Users can view their pings"
ON pings FOR SELECT
TO authenticated
USING (from_user_id = auth.uid() OR to_user_id = auth.uid());

DROP POLICY IF EXISTS "Users can send pings" ON pings;
CREATE POLICY "Users can send pings"
ON pings FOR INSERT
TO authenticated
WITH CHECK (from_user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update received pings" ON pings;
CREATE POLICY "Users can update received pings"
ON pings FOR UPDATE
TO authenticated
USING (to_user_id = auth.uid());

-- Service connections policies
DROP POLICY IF EXISTS "Users can manage own connections" ON service_connections;
CREATE POLICY "Users can manage own connections"
ON service_connections FOR ALL
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Feed items policies
DROP POLICY IF EXISTS "Users can view all feed items" ON feed_items;
CREATE POLICY "Users can view all feed items"
ON feed_items FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "Users can manage own feed items" ON feed_items;
CREATE POLICY "Users can manage own feed items"
ON feed_items FOR ALL
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Handle history policies
DROP POLICY IF EXISTS "Users can view own handle history" ON handle_history;
CREATE POLICY "Users can view own handle history"
ON handle_history FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Handle reservations policies
DROP POLICY IF EXISTS "Users can view own reservations" ON handle_reservations;
CREATE POLICY "Users can view own reservations"
ON handle_reservations FOR SELECT
TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can create own reservations" ON handle_reservations;
CREATE POLICY "Users can create own reservations"
ON handle_reservations FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can delete own reservations" ON handle_reservations;
CREATE POLICY "Users can delete own reservations"
ON handle_reservations FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- Calls policies
DROP POLICY IF EXISTS "Users can view their calls" ON calls;
CREATE POLICY "Users can view their calls"
ON calls FOR SELECT
TO authenticated
USING (caller_id = auth.uid() OR callee_id = auth.uid());

DROP POLICY IF EXISTS "Users can initiate calls" ON calls;
CREATE POLICY "Users can initiate calls"
ON calls FOR INSERT
TO authenticated
WITH CHECK (caller_id = auth.uid());

DROP POLICY IF EXISTS "Users can update their calls" ON calls;
CREATE POLICY "Users can update their calls"
ON calls FOR UPDATE
TO authenticated
USING (caller_id = auth.uid() OR callee_id = auth.uid());

-- ============================================================================
-- STORAGE POLICIES
-- ============================================================================

-- Create storage bucket for chat media (run via Supabase Dashboard or API)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'chat-media',
  'chat-media',
  false,
  52428800, -- 50MB
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp', 
        'audio/m4a', 'audio/mp3', 'audio/wav', 'audio/mpeg',
        'video/mp4', 'video/quicktime',
        'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS policies
DROP POLICY IF EXISTS "Users can upload to their own folder" ON storage.objects;
CREATE POLICY "Users can upload to their own folder"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'chat-media' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can read their own files" ON storage.objects;
CREATE POLICY "Users can read their own files"
ON storage.objects FOR SELECT
TO authenticated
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
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'chat-media' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON TABLE users IS 'User profiles with handle system';
COMMENT ON TABLE messages IS 'Chat messages with media support';
COMMENT ON TABLE pings IS 'Quick ping notifications between users';
COMMENT ON TABLE service_connections IS 'External service integrations';
COMMENT ON TABLE feed_items IS 'Social feed posts';
COMMENT ON TABLE handle_history IS 'Tracks all handle changes for users';
COMMENT ON TABLE handle_reservations IS 'Temporary handle reservations during signup';
COMMENT ON TABLE calls IS 'Voice and video call records';

COMMENT ON COLUMN users.handle_changed_at IS 'Last time the user changed their handle (for rate limiting)';
COMMENT ON FUNCTION public.is_handle_available(TEXT) IS 'Check if a handle is available (not taken or reserved)';
COMMENT ON FUNCTION public.cleanup_expired_reservations() IS 'Remove expired handle reservations';

-- Grants
GRANT EXECUTE ON FUNCTION public.cleanup_expired_reservations() TO authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_reservations() TO service_role;

-- ============================================================================
-- GRANTS
-- ============================================================================

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
