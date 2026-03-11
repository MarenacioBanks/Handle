-- Migration: Fix is_handle_available function
-- This migration ensures the handle availability check function exists
-- and has proper permissions for the PostgREST API
-- Applied: 2026-03-10

BEGIN;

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
-- This is important for the new function to be immediately available
NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- ADD COMMENTS FOR DOCUMENTATION
-- ============================================================================

COMMENT ON FUNCTION public.is_handle_available(TEXT) IS 'Check if a handle is available (not taken or reserved). Parameter: check_handle (TEXT)';
COMMENT ON FUNCTION public.is_handle_available(JSONB) IS 'Check if a handle is available using JSON parameter. Accepts {"check_handle": "value"} or {"handle": "value"}';
COMMENT ON FUNCTION public.is_handle_available(JSON) IS 'Check if a handle is available using JSON parameter. Accepts {"check_handle": "value"} or {"handle": "value"}';

COMMIT;

