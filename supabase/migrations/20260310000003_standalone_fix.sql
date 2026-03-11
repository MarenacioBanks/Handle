
c:/Users/ether/Downloads/HandleV5/supabase/migrations/20260310000003_standalone_fix.sql
</absolute_path>
<parameter name="content">
-- ============================================================================
-- STANDALONE FIX: Users table + is_handle_available function
-- Run this FIRST before any other migrations
-- This creates the minimum required tables and functions
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. USERS TABLE (must exist first)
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

-- Unique handle index
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_handle_unique ON users (LOWER(handle));
CREATE INDEX IF NOT EXISTS idx_users_handle_search ON users (handle text_pattern_ops);

-- Handle format constraints
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_handle_format_check;
ALTER TABLE users ADD CONSTRAINT users_handle_format_check CHECK (handle ~ '^[a-z0-9_]{3,20}$');

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_handle_no_leading_number_check;
ALTER TABLE users ADD CONSTRAINT users_handle_no_leading_number_check CHECK (handle !~ '^\d');

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_handle_no_consecutive_underscores_check;
ALTER TABLE users ADD CONSTRAINT users_handle_no_consecutive_underscores_check CHECK (handle !~ '__');

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_handle_no_edge_underscores_check;
ALTER TABLE users ADD CONSTRAINT users_handle_no_edge_underscores_check CHECK (handle !~ '^_|_$');

-- ============================================================================
-- 2. HANDLE RESERVATIONS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.handle_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  handle TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  reserved_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_handle_reservations_expires_at ON handle_reservations(expires_at);

-- ============================================================================
-- 3. HANDLE HISTORY TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.handle_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  old_handle TEXT,
  new_handle TEXT NOT NULL,
  changed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  reason TEXT
);

CREATE INDEX IF NOT EXISTS idx_handle_history_user_id ON handle_history(user_id, changed_at DESC);

-- ============================================================================
-- 4. ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE handle_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE handle_history ENABLE ROW LEVEL SECURITY;

-- Users policies
DROP POLICY IF EXISTS "Users can view all profiles" ON users;
CREATE POLICY "Users can view all profiles" ON users FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users can update own profile" ON users;
CREATE POLICY "Users can update own profile" ON users FOR UPDATE TO authenticated USING (id = auth.uid());

DROP POLICY IF EXISTS "Users can insert their own profile" ON users;
CREATE POLICY "Users can insert their own profile" ON users FOR INSERT TO authenticated WITH CHECK (id = auth.uid());

-- Handle history policies
DROP POLICY IF EXISTS "Users can view own handle history" ON handle_history;
CREATE POLICY "Users can view own handle history" ON handle_history FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Handle reservations policies
DROP POLICY IF EXISTS "Users can view own reservations" ON handle_reservations;
CREATE POLICY "Users can view own reservations" ON handle_reservations FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can create own reservations" ON handle_reservations;
CREATE POLICY "Users can create own reservations" ON handle_reservations FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can delete own reservations" ON handle_reservations;
CREATE POLICY "Users can delete own reservations" ON handle_reservations FOR DELETE TO authenticated USING (user_id = auth.uid());

-- ============================================================================
-- 5. IS_HANDLE_AVAILABLE FUNCTION
-- ============================================================================

DROP FUNCTION IF EXISTS public.is_handle_available(TEXT);
DROP FUNCTION IF EXISTS public.is_handle_available(JSON);
DROP FUNCTION IF EXISTS public.is_handle_available(JSONB);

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
  IF check_handle IS NULL OR LENGTH(TRIM(check_handle)) = 0 THEN
    RETURN FALSE;
  END IF;

  SELECT EXISTS(SELECT 1 FROM public.users WHERE LOWER(handle) = LOWER(check_handle)) INTO handle_exists;
  IF handle_exists THEN
    RETURN FALSE;
  END IF;
  
  SELECT EXISTS(
    SELECT 1 FROM public.handle_reservations 
    WHERE LOWER(handle) = LOWER(check_handle) AND expires_at > NOW()
  ) INTO reservation_exists;
  
  RETURN NOT reservation_exists;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.is_handle_available(TEXT) TO anon, authenticated, service_role;

-- Refresh PostgREST cache
NOTIFY pgrst, 'reload schema';

COMMIT;
