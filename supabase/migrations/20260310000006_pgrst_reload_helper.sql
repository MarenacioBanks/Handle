-- =============================================================================
-- PostgREST schema-reload helper
--
-- Creates a SECURITY DEFINER function so authenticated clients can trigger a
-- PostgREST schema cache reload via:
--
--   supabase.rpc('reload_postgrest_schema')
--
-- Useful when DDL is applied outside of Supabase migrations (e.g. manual SQL
-- Editor changes) and the app starts seeing PGRST204 / PGRST200 errors.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.reload_postgrest_schema()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT pg_notify('pgrst', 'reload schema');
$$;

-- Only service_role and postgres should be able to call this.
-- Revoke from anon/authenticated so random clients can't spam reloads.
REVOKE ALL ON FUNCTION public.reload_postgrest_schema() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.reload_postgrest_schema() FROM anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.reload_postgrest_schema() TO service_role, postgres;

-- Fire an immediate reload now that this function is installed.
SELECT pg_notify('pgrst', 'reload schema');
