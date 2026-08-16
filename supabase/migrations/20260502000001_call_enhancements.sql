-- ============================================================================
-- Call Enhancements Migration
-- Adds: call_recordings, group_calls, group_call_participants tables
-- ============================================================================

BEGIN;

-- ── call_recordings ───────────────────────────────────────────────────────
-- Stores metadata for recorded calls; the actual media lives in Supabase Storage
-- under the `call-recordings` bucket at path `{user_id}/{call_record_id}.{ext}`.

CREATE TABLE IF NOT EXISTS public.call_recordings (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  call_record_id   UUID REFERENCES public.sip_call_records(id) ON DELETE SET NULL,
  user_id          UUID REFERENCES public.users(id) ON DELETE SET NULL,
  storage_path     TEXT NOT NULL,
  duration_seconds INTEGER,
  transcript       TEXT,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_call_recordings_user_id
  ON public.call_recordings(user_id);

CREATE INDEX IF NOT EXISTS idx_call_recordings_call_record_id
  ON public.call_recordings(call_record_id);

CREATE INDEX IF NOT EXISTS idx_call_recordings_created_at
  ON public.call_recordings(created_at DESC);

ALTER TABLE public.call_recordings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own recordings" ON public.call_recordings;
CREATE POLICY "Users can manage own recordings"
  ON public.call_recordings
  FOR ALL
  TO authenticated
  USING  (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ── group_calls ───────────────────────────────────────────────────────────
-- One row per group call room; call_type is 'voice' or 'video'.

CREATE TABLE IF NOT EXISTS public.group_calls (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id        TEXT UNIQUE NOT NULL,
  created_by     UUID REFERENCES public.users(id) ON DELETE SET NULL,
  call_type      TEXT NOT NULL DEFAULT 'voice'
                 CHECK (call_type IN ('voice', 'video')),
  started_at     TIMESTAMPTZ DEFAULT NOW(),
  ended_at       TIMESTAMPTZ,
  max_participants INTEGER DEFAULT 6
);

CREATE INDEX IF NOT EXISTS idx_group_calls_room_id
  ON public.group_calls(room_id);

CREATE INDEX IF NOT EXISTS idx_group_calls_created_by
  ON public.group_calls(created_by);

CREATE INDEX IF NOT EXISTS idx_group_calls_started_at
  ON public.group_calls(started_at DESC);

ALTER TABLE public.group_calls ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can read group calls" ON public.group_calls;
CREATE POLICY "Authenticated users can read group calls"
  ON public.group_calls
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Creators can manage group calls" ON public.group_calls;
CREATE POLICY "Creators can manage group calls"
  ON public.group_calls
  FOR ALL
  TO authenticated
  USING  (created_by = auth.uid())
  WITH CHECK (created_by = auth.uid());

-- ── group_call_participants ───────────────────────────────────────────────
-- Tracks who joined/left each group call for analytics and billing.

CREATE TABLE IF NOT EXISTS public.group_call_participants (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_call_id UUID NOT NULL REFERENCES public.group_calls(id) ON DELETE CASCADE,
  user_id      UUID REFERENCES public.users(id) ON DELETE SET NULL,
  handle       TEXT,
  joined_at    TIMESTAMPTZ DEFAULT NOW(),
  left_at      TIMESTAMPTZ,
  duration_seconds INTEGER GENERATED ALWAYS AS (
    EXTRACT(EPOCH FROM (COALESCE(left_at, NOW()) - joined_at))::INTEGER
  ) STORED
);

CREATE INDEX IF NOT EXISTS idx_gcp_group_call_id
  ON public.group_call_participants(group_call_id);

CREATE INDEX IF NOT EXISTS idx_gcp_user_id
  ON public.group_call_participants(user_id);

ALTER TABLE public.group_call_participants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own participation" ON public.group_call_participants;
CREATE POLICY "Users can read own participation"
  ON public.group_call_participants
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can manage own participation" ON public.group_call_participants;
CREATE POLICY "Users can manage own participation"
  ON public.group_call_participants
  FOR ALL
  TO authenticated
  USING  (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ── Supabase Storage bucket (declarative; applied via Supabase dashboard or CLI) ──
-- Create the bucket with the JS client if it doesn't already exist.
-- This migration cannot create storage buckets directly via SQL, but documents
-- the expected bucket configuration:
--
--   bucket name : call-recordings
--   public      : false  (signed URLs required for playback)
--   file limit  : 500 MB
--   allowed MIME: audio/*, video/*

COMMIT;
