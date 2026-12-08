-- Phase 06: Photo and Video Sharing (15 MB Private Storage)

-- 1. Create/configure private 'conversation-media' bucket (15 MiB = 15,728,640 bytes)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'conversation-media',
  'conversation-media',
  false,
  15728640,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Storage RLS policies on storage.objects for 'conversation-media'
-- Path convention: {conversation_id}/{sender_id}/{message_uuid}.{ext}
-- Segment 1: conversation_id (must be valid UUID and caller must be a member)
-- Segment 2: sender_id (must equal auth.uid()::text on INSERT and DELETE)

DROP POLICY IF EXISTS "conversation_media_select_member" ON storage.objects;
CREATE POLICY "conversation_media_select_member"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'conversation-media'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND CASE
      WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN public.is_conversation_member(((storage.foldername(name))[1])::uuid, auth.uid())
      ELSE false
    END
  );

DROP POLICY IF EXISTS "conversation_media_insert_member_owner" ON storage.objects;
CREATE POLICY "conversation_media_insert_member_owner"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'conversation-media'
    AND (storage.foldername(name))[2] = auth.uid()::text
    AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND CASE
      WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN public.is_conversation_member(((storage.foldername(name))[1])::uuid, auth.uid())
      ELSE false
    END
  );

DROP POLICY IF EXISTS "conversation_media_delete_member_owner" ON storage.objects;
CREATE POLICY "conversation_media_delete_member_owner"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'conversation-media'
    AND (storage.foldername(name))[2] = auth.uid()::text
    AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND CASE
      WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN public.is_conversation_member(((storage.foldername(name))[1])::uuid, auth.uid())
      ELSE false
    END
  );
