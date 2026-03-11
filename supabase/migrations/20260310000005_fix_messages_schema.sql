-- =============================================================================
-- FIX: messages table — receiver_id column + RLS + schema cache reload
--
-- ROOT CAUSES fixed in this file:
--   1. No explicit BEGIN/COMMIT — Supabase CLI wraps each file in its own
--      transaction. An inner BEGIN/COMMIT creates a savepoint; if ANY step
--      errors the whole thing rolls back and NOTIFY never fires.
--   2. ALTER TABLE … ADD COLUMN IF NOT EXISTS (PG10+) replaces the DO $$ …
--      information_schema check, which can see stale catalog data inside a
--      long-running transaction.
--   3. pg_notify() is the last statement so it only runs after all DDL
--      succeeds and the outer transaction commits.
-- =============================================================================

-- ── 1. Create the table from scratch if it doesn't exist yet ─────────────────
CREATE TABLE IF NOT EXISTS public.messages (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id       UUID        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  receiver_id     UUID        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  content         TEXT,
  read_at         TIMESTAMPTZ,
  media_url       TEXT,
  media_type      TEXT        CHECK (media_type IN ('image','voice','video','file')),
  media_size      INTEGER,
  media_mime_type TEXT,
  media_duration  INTEGER,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ── 2. Patch any pre-existing table that is missing individual columns ────────
--      ADD COLUMN IF NOT EXISTS is atomic and idempotent — no DO block needed.
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS receiver_id     UUID        REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS sender_id       UUID        REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS content         TEXT;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS read_at         TIMESTAMPTZ;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS media_url       TEXT;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS media_type      TEXT;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS media_size      INTEGER;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS media_mime_type TEXT;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS media_duration  INTEGER;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS created_at      TIMESTAMPTZ DEFAULT NOW();

-- ── 3. Backfill receiver_id from to_user_id / sender_id from from_user_id ─────
--      Only runs if those legacy columns exist; safe no-op otherwise.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'to_user_id'
  ) THEN
    UPDATE public.messages SET receiver_id = to_user_id WHERE receiver_id IS NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'from_user_id'
  ) THEN
    UPDATE public.messages SET sender_id = from_user_id WHERE sender_id IS NULL;
  END IF;
END $$;

-- ── 4. Indexes ────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_messages_sender_id    ON public.messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver_id  ON public.messages(receiver_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at   ON public.messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON public.messages(sender_id, receiver_id, created_at DESC);

-- ── 5. Row Level Security ─────────────────────────────────────────────────────
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own messages"    ON public.messages;
CREATE POLICY "Users can view own messages" ON public.messages
  FOR SELECT TO authenticated
  USING (sender_id = auth.uid() OR receiver_id = auth.uid());

DROP POLICY IF EXISTS "Users can send messages"        ON public.messages;
CREATE POLICY "Users can send messages" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid());

DROP POLICY IF EXISTS "Users can mark messages read"   ON public.messages;
CREATE POLICY "Users can mark messages read" ON public.messages
  FOR UPDATE TO authenticated
  USING (receiver_id = auth.uid());

-- ── 6. Schema cache reload ────────────────────────────────────────────────────
--      pg_notify() fires when the surrounding transaction (managed by Supabase
--      CLI or SQL Editor autocommit) commits — guaranteed to run AFTER all DDL.
SELECT pg_notify('pgrst', 'reload schema');
