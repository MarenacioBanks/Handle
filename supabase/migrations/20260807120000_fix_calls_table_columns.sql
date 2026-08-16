-- ============================================================================
-- Fix `calls` table: add columns the app has always expected but the live
-- table never had.
--
-- Root cause: the live `public.calls` table predates this repo's migration
-- history (it has only id/caller_id/callee_id/status/created_at/updated_at).
-- Every later migration that (re)defines `calls` uses
-- `CREATE TABLE IF NOT EXISTS`, so it silently no-opped against the
-- pre-existing table instead of adding call_type/started_at/ended_at/
-- duration/quality_metrics. lib/call-logger.ts writes and orders by
-- `started_at`, which is why fetchRecent() has been failing with
-- "column calls.started_at does not exist".
-- ============================================================================

BEGIN;

ALTER TABLE public.calls
  ADD COLUMN IF NOT EXISTS call_type TEXT NOT NULL DEFAULT 'voice',
  ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS ended_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS duration INTEGER,
  ADD COLUMN IF NOT EXISTS quality_metrics JSONB;

ALTER TABLE public.calls
  DROP CONSTRAINT IF EXISTS calls_call_type_check;
ALTER TABLE public.calls
  ADD CONSTRAINT calls_call_type_check CHECK (call_type IN ('voice', 'video'));

ALTER TABLE public.calls
  ALTER COLUMN status SET DEFAULT 'pending';

ALTER TABLE public.calls
  DROP CONSTRAINT IF EXISTS calls_status_check;
ALTER TABLE public.calls
  ADD CONSTRAINT calls_status_check
  CHECK (status IN ('pending', 'ringing', 'active', 'ended', 'missed'));

CREATE INDEX IF NOT EXISTS idx_calls_started_at ON public.calls(started_at DESC);

-- lib/call-logger.ts relies on a Realtime INSERT event on `calls` as the
-- DB-backed incoming-call signal; make sure the table is actually published.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'calls'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.calls;
  END IF;
END $$;

COMMIT;
