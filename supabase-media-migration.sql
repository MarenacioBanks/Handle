-- Migration: Add media support to messages table
-- This extends the messages table to support images, voice messages, videos, and files

-- Add new columns to messages table
ALTER TABLE messages
ADD COLUMN IF NOT EXISTS media_url TEXT,
ADD COLUMN IF NOT EXISTS media_type TEXT CHECK (media_type IN ('image', 'voice', 'video', 'file')),
ADD COLUMN IF NOT EXISTS media_size INTEGER,
ADD COLUMN IF NOT EXISTS media_mime_type TEXT,
ADD COLUMN IF NOT EXISTS media_duration INTEGER; -- For voice/video messages in seconds

-- Add index for faster media queries
CREATE INDEX IF NOT EXISTS idx_messages_media_type ON messages(media_type) WHERE media_type IS NOT NULL;

-- Add index for media URL lookups
CREATE INDEX IF NOT EXISTS idx_messages_media_url ON messages(media_url) WHERE media_url IS NOT NULL;

-- Update content column to be nullable (for media-only messages)
ALTER TABLE messages ALTER COLUMN content DROP NOT NULL;

-- Add constraint: either content or media_url must be present
ALTER TABLE messages
ADD CONSTRAINT messages_content_or_media_check 
CHECK (content IS NOT NULL OR media_url IS NOT NULL);

-- Create storage bucket for chat media (run this in Supabase Dashboard or via API)
-- This is a reference - actual bucket creation happens in the app code
/*
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'chat-media',
  'chat-media',
  false,
  52428800, -- 50MB limit
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp', 
        'audio/m4a', 'audio/mp3', 'audio/wav', 'audio/mpeg',
        'video/mp4', 'video/quicktime',
        'application/pdf']
);
*/

-- Create RLS policies for storage bucket
-- Users can upload files to their own folder
CREATE POLICY "Users can upload to their own folder"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'chat-media' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Users can read files they uploaded or received in messages
CREATE POLICY "Users can read their own files"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'chat-media' AND (
    (storage.foldername(name))[1] = auth.uid()::text OR
    EXISTS (
      SELECT 1 FROM messages
      WHERE media_url LIKE '%' || name || '%'
      AND (sender_id = auth.uid() OR receiver_id = auth.uid())
    )
  )
);

-- Users can delete their own files
CREATE POLICY "Users can delete their own files"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'chat-media' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Add comment for documentation
COMMENT ON COLUMN messages.media_url IS 'Supabase Storage URL for media attachments (images, voice, video, files)';
COMMENT ON COLUMN messages.media_type IS 'Type of media: image, voice, video, or file';
COMMENT ON COLUMN messages.media_size IS 'Size of media file in bytes';
COMMENT ON COLUMN messages.media_mime_type IS 'MIME type of the media file';
COMMENT ON COLUMN messages.media_duration IS 'Duration in seconds for voice/video messages';
