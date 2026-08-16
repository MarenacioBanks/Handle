-- ============================================================================
-- Unified Communications Endpoints Migration
-- Adds: sip_uri, email_alias to users table
-- Adds: mailbox table for inbound email storage
-- Adds: auto-generation of UC endpoints on handle registration
-- ============================================================================

BEGIN;

-- ── Add UC endpoint columns to users ─────────────────────────────────────
-- These columns store the derived communication endpoints for each user.
-- When a handle is claimed/changed, a trigger auto-generates them.

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS sip_uri      TEXT,
  ADD COLUMN IF NOT EXISTS email_alias  TEXT;

-- Unique indexes to prevent collisions (case-insensitive for email)
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_sip_uri
  ON public.users (sip_uri) WHERE sip_uri IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_alias
  ON public.users (lower(email_alias)) WHERE email_alias IS NOT NULL;

-- ── Mailbox table for inbound/outbound email storage ─────────────────────
-- Stores email messages (both sent and received) for each user.

CREATE TABLE IF NOT EXISTS public.mailbox (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  direction       TEXT NOT NULL DEFAULT 'inbound'
                  CHECK (direction IN ('inbound', 'outbound')),
  from_address    TEXT NOT NULL,
  from_name       TEXT,
  to_address      TEXT NOT NULL,
  to_name         TEXT,
  subject         TEXT NOT NULL DEFAULT '',
  body_text       TEXT,
  body_html       TEXT,
  -- Thread grouping: replies share the same thread_id
  thread_id       UUID,
  in_reply_to     UUID REFERENCES public.mailbox(id) ON DELETE SET NULL,
  -- Status tracking
  read_at         TIMESTAMPTZ,
  starred         BOOLEAN DEFAULT FALSE,
  archived        BOOLEAN DEFAULT FALSE,
  -- Provider metadata (e.g. Resend message ID)
  provider_id     TEXT,
  -- Timestamps
  sent_at         TIMESTAMPTZ DEFAULT NOW(),
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mailbox_user_id
  ON public.mailbox(user_id);

CREATE INDEX IF NOT EXISTS idx_mailbox_thread_id
  ON public.mailbox(thread_id) WHERE thread_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_mailbox_user_direction
  ON public.mailbox(user_id, direction);

CREATE INDEX IF NOT EXISTS idx_mailbox_user_unread
  ON public.mailbox(user_id, read_at) WHERE read_at IS NULL AND direction = 'inbound';

CREATE INDEX IF NOT EXISTS idx_mailbox_sent_at
  ON public.mailbox(sent_at DESC);

CREATE INDEX IF NOT EXISTS idx_mailbox_to_address
  ON public.mailbox(lower(to_address));

ALTER TABLE public.mailbox ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own mail" ON public.mailbox;
CREATE POLICY "Users can read own mail"
  ON public.mailbox
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can insert own outbound mail" ON public.mailbox;
CREATE POLICY "Users can insert own outbound mail"
  ON public.mailbox
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid() AND direction = 'outbound');

DROP POLICY IF EXISTS "Users can update own mail" ON public.mailbox;
CREATE POLICY "Users can update own mail"
  ON public.mailbox
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid());

-- Service role can insert inbound mail (from webhook)
DROP POLICY IF EXISTS "Service can insert inbound mail" ON public.mailbox;
CREATE POLICY "Service can insert inbound mail"
  ON public.mailbox
  FOR INSERT
  TO service_role
  WITH CHECK (true);

-- ── Trigger: auto-generate UC endpoints when handle changes ──────────────
-- Derives sip_uri and email_alias from the handle.
-- Domain is configurable via app.settings or defaults to 'handle.app'.

CREATE OR REPLACE FUNCTION public.generate_uc_endpoints()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sip_domain  TEXT;
  email_domain TEXT;
BEGIN
  -- Use configurable domains; fall back to defaults
  sip_domain   := coalesce(current_setting('app.sip_domain', true), 'handle.app');
  email_domain := coalesce(current_setting('app.email_domain', true), 'handle.app');

  -- Only regenerate when the handle actually changed
  IF NEW.handle IS NOT NULL AND (OLD.handle IS NULL OR NEW.handle <> OLD.handle) THEN
    -- Skip placeholder handles (user_XXXX...)
    IF NEW.handle !~ '^user_' THEN
      NEW.sip_uri     := 'sip:' || lower(NEW.handle) || '@' || sip_domain;
      NEW.email_alias := lower(NEW.handle) || '@' || email_domain;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_generate_uc_endpoints ON public.users;
CREATE TRIGGER trg_generate_uc_endpoints
  BEFORE INSERT OR UPDATE OF handle ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_uc_endpoints();

-- ── Backfill existing users who already have real handles ─────────────────
UPDATE public.users
SET
  sip_uri     = 'sip:' || lower(handle) || '@handle.app',
  email_alias = lower(handle) || '@handle.app'
WHERE handle IS NOT NULL
  AND handle !~ '^user_'
  AND sip_uri IS NULL;

-- ── RPC: resolve handle to full endpoint bundle ──────────────────────────
-- Returns all communication endpoints for a given handle in one call.

CREATE OR REPLACE FUNCTION public.resolve_handle_endpoints(lookup_handle TEXT)
RETURNS TABLE (
  user_id     UUID,
  handle      TEXT,
  full_name   TEXT,
  avatar_url  TEXT,
  verified    BOOLEAN,
  sip_uri     TEXT,
  email_alias TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    u.id,
    u.handle,
    u.full_name,
    u.avatar_url,
    COALESCE(u.verified, false),
    u.sip_uri,
    u.email_alias
  FROM public.users u
  WHERE lower(u.handle) = lower(lookup_handle)
  LIMIT 1;
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_handle_endpoints(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_handle_endpoints(TEXT) TO anon;

COMMIT;
