-- Complete Schema Migration with Handle Availability Function
-- This migration creates all necessary tables and the is_handle_available function
-- Applied: 2026-03-10

BEGIN;

-- ============================================================================
-- USERS TABLE (required for handle system)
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

-- Add check constraint: no consecutive underscores
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_handle_no_consecutive_underscores_check;
ALTER TABLE users ADD CONSTRAINT users_handle_no_consecutive_underscores_check CHECK (handle !~ '__');

-- Add check constraint: no leading/trailing underscores
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_handle_no_edge_underscores_check;
ALTER TABLE users ADD CONSTRAINT users_handle_no_edge_underscores_check CHECK (handle !~ '^_|_$');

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
-- HANDLE HISTORY TABLE (optional - for tracking changes)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.handle_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  old_handle TEXT,
  new_handle TEXT NOT NULL,
  changed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  reason TEXT
);

-- Add index for handle history queries
CREATE INDEX IF NOT EXISTS idx_handle_history_user_id ON handle_history(user_id, changed_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE handle_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE handle_history ENABLE ROW LEVEL SECURITY;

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

-- ============================================================================
-- HANDLE AVAILABILITY FUNCTION
-- ============================================================================

-- Drop existing functions if they exist (to ensure clean creation)
DROP FUNCTION IF EXISTS public.is_handle_available(TEXT);
DROP FUNCTION IF EXISTS public.is_handle_available(JSON);
DROP FUNCTION IF EXISTS public.is_handle_available(JSONB);

-- Create the main function with check_handle parameter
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
  -- Validate input
  IF check_handle IS NULL OR LENGTH(TRIM(check_handle)) = 0 THEN
    RETURN FALSE;
  END IF;

  -- Check if handle exists in users table (case-insensitive)
  SELECT EXISTS(
    SELECT 1 FROM public.users 
    WHERE LOWER(handle) = LOWER(check_handle)
  ) INTO handle_exists;
  
  IF handle_exists THEN
    RETURN FALSE;
  END IF;
  
  -- Check if handle is reserved and not expired
  SELECT EXISTS(
    SELECT 1 FROM public.handle_reservations 
    WHERE LOWER(handle) = LOWER(check_handle) 
    AND expires_at > NOW()
  ) INTO reservation_exists;
  
  RETURN NOT reservation_exists;
END;
$$;

-- Create overload with 'handle' parameter name
CREATE OR REPLACE FUNCTION public.is_handle_available(handle TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_handle_available(check_handle := handle);
$$;

-- Create JSONB wrapper overload (PostgREST may pass JSON)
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
    RAISE EXCEPTION 'is_handle_available requires check_handle or handle parameter';
  END IF;
  RETURN public.is_handle_available(h);
END;
$$;

-- Create JSON wrapper overload (PostgREST may pass JSON)
CREATE OR REPLACE FUNCTION public.is_handle_available(args json)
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
    RAISE EXCEPTION 'is_handle_available requires check_handle or handle parameter';
  END IF;
  RETURN public.is_handle_available(h);
END;
$$;

-- ============================================================================
-- GRANT PERMISSIONS
-- ============================================================================

-- Grant execute permissions to anon role (needed for unauthenticated calls)
GRANT EXECUTE ON FUNCTION public.is_handle_available(TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.is_handle_available(JSONB) TO anon;
GRANT EXECUTE ON FUNCTION public.is_handle_available(JSON) TO anon;

-- Grant execute permissions to authenticated role
GRANT EXECUTE ON FUNCTION public.is_handle_available(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_handle_available(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_handle_available(JSON) TO authenticated;

-- Grant execute permissions to service_role (for admin operations)
GRANT EXECUTE ON FUNCTION public.is_handle_available(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.is_handle_available(JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION public.is_handle_available(JSON) TO service_role;

-- ============================================================================
-- REFRESH POSTGREST SCHEMA CACHE
-- ============================================================================

-- Notify PostgREST to reload the schema cache
NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- ADD COMMENTS FOR DOCUMENTATION
-- ============================================================================

COMMENT ON FUNCTION public.is_handle_available(TEXT) IS 'Check if a handle is available (not taken or reserved). Parameter: check_handle (TEXT)';
COMMENT ON FUNCTION public.is_handle_available(JSONB) IS 'Check if a handle is available using JSON parameter';
COMMENT ON FUNCTION public.is_handle_available(JSON) IS 'Check if a handle is available using JSON parameter';

COMMIT;

