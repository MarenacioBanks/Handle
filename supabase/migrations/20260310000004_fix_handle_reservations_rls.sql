-- Migration: Fix handle_reservations RLS for UPSERT + cleanup
-- Ensures authenticated users can refresh their reservation via UPSERT (requires UPDATE policy)
-- and ensures cleanup_expired_reservations can run under RLS.

BEGIN;

-- -----------------------------------------------------------------------------
-- handle_reservations: allow authenticated users to UPDATE their own reservations
-- Required because the app uses upsert({ onConflict: 'handle' }) to refresh expiry.
-- -----------------------------------------------------------------------------

ALTER TABLE public.handle_reservations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can update own reservations" ON public.handle_reservations;
CREATE POLICY "Users can update own reservations"
ON public.handle_reservations
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- -----------------------------------------------------------------------------
-- cleanup_expired_reservations: make it SECURITY DEFINER so it can delete expired
-- rows even though normal users cannot see/delete other users' reservations.
-- -----------------------------------------------------------------------------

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

-- Keep execute limited; the function is SECURITY DEFINER.
GRANT EXECUTE ON FUNCTION public.cleanup_expired_reservations() TO authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_reservations() TO service_role;

-- Notify PostgREST to reload schema cache (so function changes are picked up).
NOTIFY pgrst, 'reload schema';

COMMIT;
