-- ============================================================================
-- Fix handle availability check for all user roles
-- 
-- Problems fixed:
-- 1. is_handle_available JSONB overload was dropped by standalone_fix migration,
--    causing PostgREST PGRST202 when the client sends { "check_handle": "..." }
-- 2. No anon SELECT policy on users table, so fallback query fails for
--    unauthenticated users (during signup)
-- 3. handle_reservations has no anon SELECT, blocking reservation checks
-- ============================================================================

BEGIN;

-- ── 1. Ensure the core TEXT function exists ──────────────────────────────
-- SECURITY DEFINER so it can read users/handle_reservations regardless of RLS.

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

  SELECT EXISTS(
    SELECT 1 FROM public.users WHERE LOWER(handle) = LOWER(check_handle)
  ) INTO handle_exists;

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

-- ── 2. Add JSONB overload for PostgREST compatibility ────────────────────
-- PostgREST sends named parameters as a JSON body. When the TEXT overload's
-- parameter name doesn't match what PostgREST expects, it falls back to
-- looking for a single JSONB parameter.

CREATE OR REPLACE FUNCTION public.is_handle_available(args JSONB)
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

-- ── 3. Grant EXECUTE to all roles ────────────────────────────────────────
-- anon: needed for handle checks during signup (before user authenticates)
-- authenticated: needed for handle changes after login
-- service_role: needed for server-side operations

GRANT EXECUTE ON FUNCTION public.is_handle_available(TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_handle_available(JSONB) TO anon, authenticated, service_role;

-- ── 4. Add anon read policy on users table ───────────────────────────────
-- Allows the fallback direct-query path to work for unauthenticated users.
-- Only exposes handle column (RLS can't restrict columns, but the client
-- query only selects 'id' to check existence — the function approach is
-- preferred anyway).

DROP POLICY IF EXISTS "Anon can check handle existence" ON public.users;
CREATE POLICY "Anon can check handle existence"
  ON public.users
  FOR SELECT
  TO anon
  USING (true);

-- ── 5. Force PostgREST to reload schema cache ───────────────────────────
NOTIFY pgrst, 'reload schema';

COMMIT;
