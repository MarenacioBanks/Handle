-- Migration: Add missing tables from previous migrations
-- This adds sip_call_records, devices tables and functions that may be missing

BEGIN;

-- ============================================================================
-- SIP CALL RECORDS TABLE (if not exists)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.sip_call_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  direction TEXT NOT NULL CHECK (direction IN ('outbound','inbound')),
  remote_uri TEXT NOT NULL,
  call_type TEXT NOT NULL CHECK (call_type IN ('voice','video')),
  status TEXT NOT NULL CHECK (status IN ('initiating','ringing','active','ended','missed','rejected','failed')),
  started_at TIMESTAMPTZ DEFAULT NOW(),
  connected_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  duration_seconds INTEGER,
  failure_reason TEXT,
  quality_metrics JSONB
);

CREATE INDEX IF NOT EXISTS idx_sip_call_records_user_id ON public.sip_call_records(user_id);
CREATE INDEX IF NOT EXISTS idx_sip_call_records_started_at ON public.sip_call_records(started_at DESC);

-- RLS
ALTER TABLE public.sip_call_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own sip call records" ON public.sip_call_records;
CREATE POLICY "Users can manage own sip call records"
ON public.sip_call_records
FOR ALL
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- DEVICES TABLE (if not exists)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('ios','android','web','unknown')),
  expo_push_token TEXT,
  fcm_token TEXT,
  apns_token TEXT,
  app_version TEXT,
  device_model TEXT,
  last_seen TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, device_id)
);

CREATE INDEX IF NOT EXISTS idx_devices_user_id ON public.devices(user_id);
CREATE INDEX IF NOT EXISTS idx_devices_last_seen ON public.devices(last_seen DESC);

-- RLS
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own devices" ON public.devices;
CREATE POLICY "Users can view own devices"
  ON public.devices FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can upsert own devices" ON public.devices;
CREATE POLICY "Users can upsert own devices"
  ON public.devices FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update own devices" ON public.devices;
CREATE POLICY "Users can update own devices"
  ON public.devices FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can delete own devices" ON public.devices;
CREATE POLICY "Users can delete own devices"
  ON public.devices FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

-- Function to cleanup expired reservations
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

-- Function to check handle availability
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
  SELECT EXISTS(
    SELECT 1 FROM public.users WHERE LOWER(handle) = LOWER(check_handle)
  ) INTO handle_exists;
  
  IF handle_exists THEN
    RETURN FALSE;
  END IF;
  
  SELECT EXISTS(
    SELECT 1 FROM public.handle_reservations 
    WHERE LOWER(handle) = LOWER(check_handle) 
    AND expires_at > NOW()
  ) INTO reservation_exists;
  
  RETURN NOT reservation_exists;
END;
$$;

-- Alternate parameter name overload
CREATE OR REPLACE FUNCTION public.is_handle_available(handle TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_handle_available(check_handle := handle);
$$;

-- jsonb wrapper overload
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
    RAISE EXCEPTION 'is_handle_available requires check_handle or handle';
  END IF;
  RETURN public.is_handle_available(check_handle := h);
END;
$$;

-- Grants
GRANT EXECUTE ON FUNCTION public.is_handle_available(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_handle_available(JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_reservations() TO authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_reservations() TO service_role;

COMMIT;


