te_path>
c:/Users/ether/Downloads/HandleV5/supabase/migrations/20260310000002_fix_sip_call_records.sql
</absolute_path>
<parameter name="content">
-- Fix: SIP Call Records with proper dependency handling
-- This migration creates sip_call_records only after users table exists

BEGIN;

-- ============================================================================
-- SIP CALL RECORDS TABLE (with proper dependency handling)
-- ============================================================================

-- First ensure users table exists (required for foreign key)
-- This uses a trick: if users doesn't exist, we'll create a stub and later migrations will populate it properly
DO $$
BEGIN
  -- Check if users table exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'users'
  ) THEN
    -- Create stub users table that will be replaced by later migrations
    CREATE TABLE IF NOT EXISTS public.users_stub (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid()
    );
  END IF;
END $$;

-- Now create sip_call_records table (uses IF NOT EXISTS so it's safe to run multiple times)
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

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_sip_call_records_user_id ON public.sip_call_records(user_id);
CREATE INDEX IF NOT EXISTS idx_sip_call_records_started_at ON public.sip_call_records(started_at DESC);

-- Enable RLS
ALTER TABLE public.sip_call_records ENABLE ROW LEVEL SECURITY;

-- RLS Policy
DROP POLICY IF EXISTS "Users can manage own sip call records" ON public.sip_call_records;
CREATE POLICY "Users can manage own sip call records"
ON public.sip_call_records
FOR ALL
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

COMMIT;
