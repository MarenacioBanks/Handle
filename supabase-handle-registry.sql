-- Migration: Handle Registry System
-- Adds constraints, indexes, and policies for handle management

-- Ensure users table has required columns
ALTER TABLE users
ADD COLUMN IF NOT EXISTS handle_changed_at TIMESTAMP WITH TIME ZONE;

-- Add unique constraint on handle (case-insensitive)
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_handle_unique 
ON users (LOWER(handle));

-- Add index for handle searches (prefix matching)
CREATE INDEX IF NOT EXISTS idx_users_handle_search 
ON users (handle text_pattern_ops);

-- Add index for handle_changed_at (for rate limiting)
CREATE INDEX IF NOT EXISTS idx_users_handle_changed_at 
ON users (handle_changed_at);

-- Add check constraint for handle format
ALTER TABLE users
DROP CONSTRAINT IF EXISTS users_handle_format_check;

ALTER TABLE users
ADD CONSTRAINT users_handle_format_check 
CHECK (handle ~ '^[a-z0-9_]{3,20}$');

-- Add check constraint: handle cannot start with number
ALTER TABLE users
DROP CONSTRAINT IF EXISTS users_handle_no_leading_number_check;

ALTER TABLE users
ADD CONSTRAINT users_handle_no_leading_number_check 
CHECK (handle !~ '^\d');

-- Add check constraint: no consecutive underscores
ALTER TABLE users
DROP CONSTRAINT IF EXISTS users_handle_no_consecutive_underscores_check;

ALTER TABLE users
ADD CONSTRAINT users_handle_no_consecutive_underscores_check 
CHECK (handle !~ '__');

-- Add check constraint: no leading/trailing underscores
ALTER TABLE users
DROP CONSTRAINT IF EXISTS users_handle_no_edge_underscores_check;

ALTER TABLE users
ADD CONSTRAINT users_handle_no_edge_underscores_check 
CHECK (handle !~ '^_|_$');

-- Create handle_history table (optional - for tracking changes)
CREATE TABLE IF NOT EXISTS handle_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  old_handle TEXT,
  new_handle TEXT NOT NULL,
  changed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  reason TEXT
);

-- Add index for handle history queries
CREATE INDEX IF NOT EXISTS idx_handle_history_user_id 
ON handle_history (user_id, changed_at DESC);

-- Create function to log handle changes
CREATE OR REPLACE FUNCTION log_handle_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.handle IS DISTINCT FROM NEW.handle THEN
    INSERT INTO handle_history (user_id, old_handle, new_handle)
    VALUES (NEW.id, OLD.handle, NEW.handle);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for handle changes
DROP TRIGGER IF EXISTS trigger_log_handle_change ON users;
CREATE TRIGGER trigger_log_handle_change
  AFTER UPDATE OF handle ON users
  FOR EACH ROW
  EXECUTE FUNCTION log_handle_change();

-- Create handle_reservations table (for temporary reservations during signup)
CREATE TABLE IF NOT EXISTS handle_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  handle TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  reserved_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Add index for reservation cleanup
CREATE INDEX IF NOT EXISTS idx_handle_reservations_expires_at 
ON handle_reservations (expires_at);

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

-- Create function to check handle availability (respecting reservations)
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
  -- Check if handle exists in users table
  SELECT EXISTS(
    SELECT 1 FROM public.users WHERE LOWER(handle) = LOWER(check_handle)
  ) INTO handle_exists;
  
  IF handle_exists THEN
    RETURN FALSE;
  END IF;
  
  -- Check if handle is reserved and not expired
  SELECT EXISTS(
    SELECT 1 FROM public.handle_reservations 
    WHERE LOWER(handle) = LOWER(check_handle) 
    AND expires_at > NOW()
  ) INTO reservation_exists;
  
  RETURN NOT reservation_exists;
END;
$$;

-- RLS Policies for handle_history
ALTER TABLE handle_history ENABLE ROW LEVEL SECURITY;

-- Users can view their own handle history
CREATE POLICY "Users can view own handle history"
ON handle_history FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Only system can insert handle history (via trigger)
CREATE POLICY "System can insert handle history"
ON handle_history FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- RLS Policies for handle_reservations
ALTER TABLE handle_reservations ENABLE ROW LEVEL SECURITY;

-- Users can view their own reservations
CREATE POLICY "Users can view own reservations"
ON handle_reservations FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Users can create reservations for themselves
CREATE POLICY "Users can create own reservations"
ON handle_reservations FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- Users can delete their own reservations
CREATE POLICY "Users can delete own reservations"
ON handle_reservations FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- Create view for handle statistics
CREATE OR REPLACE VIEW handle_stats AS
SELECT 
  COUNT(*) as total_handles,
  COUNT(DISTINCT LEFT(handle, 1)) as unique_first_chars,
  AVG(LENGTH(handle)) as avg_length,
  MIN(LENGTH(handle)) as min_length,
  MAX(LENGTH(handle)) as max_length
FROM users
WHERE handle IS NOT NULL;

-- Add comments for documentation
COMMENT ON TABLE handle_history IS 'Tracks all handle changes for users';
COMMENT ON TABLE handle_reservations IS 'Temporary handle reservations during signup flow';
COMMENT ON COLUMN users.handle_changed_at IS 'Last time the user changed their handle (for rate limiting)';
COMMENT ON FUNCTION public.is_handle_available(TEXT) IS 'Check if a handle is available (not taken or reserved)';
COMMENT ON FUNCTION public.cleanup_expired_reservations() IS 'Remove expired handle reservations';

-- Create scheduled job to cleanup expired reservations (if pg_cron is available)
-- This requires the pg_cron extension
-- Uncomment if you have pg_cron enabled:
/*
SELECT cron.schedule(
  'cleanup-expired-handle-reservations',
  '*/15 * * * *',  -- Every 15 minutes
  'SELECT cleanup_expired_reservations();'
);
*/

-- Grant permissions
GRANT SELECT ON handle_stats TO authenticated;
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_handle_available(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_reservations() TO authenticated;
