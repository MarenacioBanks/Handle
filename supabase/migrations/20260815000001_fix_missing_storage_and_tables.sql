-- ============================================================================
-- Repair migration: recreate objects that earlier migrations (20260207000004,
-- 20260502000001) were recorded as "applied" for, but that never actually
-- landed on the live database — the DB was reset/recreated at some point
-- without re-running the DDL, while the migration ledger was seeded as if it
-- had run. Concretely this fixes:
--
--   1. No storage buckets exist at all (`chat-media`, `call-recordings`),
--      so lib/storage.ts and lib/call-recorder.ts uploads fail silently.
--   2. `storage.objects` has zero RLS policies, so even after the buckets
--      exist, uploads would be rejected.
--   3. `call_recordings`, `group_calls`, `group_call_participants` tables
--      don't exist. `call_recordings` is live-wired into the voice/video
--      call screens via callRecorder.stopAndSave(), so post-call recording
--      save is currently broken.
--
-- All statements are idempotent (IF NOT EXISTS / ON CONFLICT / DROP POLICY
-- IF EXISTS) so this is safe to re-run.
-- ============================================================================

BEGIN;

-- ── Storage buckets ─────────────────────────────────────────────────────────

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'chat-media',
  'chat-media',
  false,
  52428800, -- 50MB, matches lib/storage.ts BUCKET_NAME config
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp',
        'audio/m4a', 'audio/mp3', 'audio/wav', 'audio/mpeg',
        'video/mp4', 'video/quicktime',
        'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'call-recordings',
  'call-recordings',
  false, -- private; playback requires signed URLs
  524288000, -- 500MB
  ARRAY['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg',
        'video/webm', 'video/mp4']
)
ON CONFLICT (id) DO NOTHING;

-- ── storage.objects RLS policies ────────────────────────────────────────────
-- Both buckets use the same per-user-folder ownership convention:
-- objects are stored at `{user_id}/...`.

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
      SELECT 1 FROM public.messages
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

DROP POLICY IF EXISTS "Users can upload their own recordings" ON storage.objects;
CREATE POLICY "Users can upload their own recordings"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'call-recordings' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can read their own recordings" ON storage.objects;
CREATE POLICY "Users can read their own recordings"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'call-recordings' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can delete their own recordings" ON storage.objects;
CREATE POLICY "Users can delete their own recordings"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'call-recordings' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ── call_recordings ───────────────────────────────────────────────────────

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

CREATE TABLE IF NOT EXISTS public.group_call_participants (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_call_id UUID NOT NULL REFERENCES public.group_calls(id) ON DELETE CASCADE,
  user_id      UUID REFERENCES public.users(id) ON DELETE SET NULL,
  handle       TEXT,
  joined_at    TIMESTAMPTZ DEFAULT NOW(),
  left_at      TIMESTAMPTZ,
  -- Not a GENERATED column: STORED generated columns require an immutable
  -- expression, and NOW() is stable, not immutable (this is why the original
  -- 20260502000001_call_enhancements migration silently failed to create
  -- this table despite being recorded as applied). Compute at read time
  -- instead, or set explicitly when a participant leaves.
  duration_seconds INTEGER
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

COMMIT;
