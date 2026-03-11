-- =============================================================================
-- FIX: Rename messages columns from_user_id → sender_id, to_user_id → receiver_id
--
-- Root cause of 23502: live DB still has from_user_id/to_user_id (NOT NULL).
-- Migration 00005 added sender_id/receiver_id as nullable duplicates alongside
-- them and created RLS policies on those new columns. Now we must:
--   1. Drop RLS policies that reference the duplicate columns (they'll be rebuilt)
--   2. Drop the nullable duplicate columns
--   3. Rename the original NOT NULL columns to the names the app expects
--   4. Relax NOT NULL on legacy columns the app no longer supplies
--   5. Add still-missing columns
--   6. Rebuild indexes + RLS
--   7. Reload PostgREST schema cache
-- =============================================================================

-- ── Step 1: Drop RLS policies that depend on sender_id / receiver_id ──────────
-- These were created by migration 00005 on the nullable duplicate columns.
-- They will be recreated in step 6 after the rename.
DROP POLICY IF EXISTS "Users can view own messages"  ON public.messages;
DROP POLICY IF EXISTS "Users can send messages"      ON public.messages;
DROP POLICY IF EXISTS "Users can mark messages read" ON public.messages;

-- ── Step 2: Drop the nullable duplicate columns (now safe, no dependents) ─────
DO $$
BEGIN
  -- Only drop sender_id if from_user_id still exists (i.e. rename hasn't run yet)
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'sender_id'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'from_user_id'
  ) THEN
    ALTER TABLE public.messages DROP COLUMN sender_id;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'receiver_id'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'to_user_id'
  ) THEN
    ALTER TABLE public.messages DROP COLUMN receiver_id;
  END IF;
END $$;

-- ── Step 3: Rename the original columns ───────────────────────────────────────
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'from_user_id'
  ) THEN
    ALTER TABLE public.messages RENAME COLUMN from_user_id TO sender_id;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'to_user_id'
  ) THEN
    ALTER TABLE public.messages RENAME COLUMN to_user_id TO receiver_id;
  END IF;
END $$;

-- ── Step 4: Relax NOT NULL on legacy columns the app no longer supplies ────────
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'from_handle'
  ) THEN
    ALTER TABLE public.messages ALTER COLUMN from_handle DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'to_handle'
  ) THEN
    ALTER TABLE public.messages ALTER COLUMN to_handle DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'content'
  ) THEN
    ALTER TABLE public.messages ALTER COLUMN content DROP NOT NULL;
  END IF;
END $$;

-- ── Step 5: Add any still-missing columns ─────────────────────────────────────
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS media_url       TEXT;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS media_type      TEXT;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS media_size      INTEGER;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS media_mime_type TEXT;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS media_duration  INTEGER;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS read_at         TIMESTAMPTZ;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS created_at      TIMESTAMPTZ DEFAULT NOW();

-- ── Step 6: Rebuild indexes and RLS ───────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_messages_sender_id    ON public.messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver_id  ON public.messages(receiver_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at   ON public.messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON public.messages(sender_id, receiver_id, created_at DESC);

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own messages" ON public.messages
  FOR SELECT TO authenticated
  USING (sender_id = auth.uid() OR receiver_id = auth.uid());

CREATE POLICY "Users can send messages" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid());

CREATE POLICY "Users can mark messages read" ON public.messages
  FOR UPDATE TO authenticated
  USING (receiver_id = auth.uid());

-- ── Step 7: Reload PostgREST schema cache ─────────────────────────────────────
SELECT pg_notify('pgrst', 'reload schema');
