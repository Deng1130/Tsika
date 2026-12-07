-- Phase 05: Real-Time Messaging, Replies and Emoji Reactions

-- 1. Messages table
CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reply_to_message_id uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  content text CHECK (content IS NULL OR char_length(content) <= 5000),
  message_type text NOT NULL DEFAULT 'text'
    CHECK (message_type IN ('text', 'image', 'video', 'system')),
  media_path text,
  media_mime_type text,
  media_size_bytes bigint
    CHECK (media_size_bytes IS NULL OR (media_size_bytes > 0 AND media_size_bytes <= 15728640)),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT messages_content_or_media_check
    CHECK (nullif(trim(content), '') IS NOT NULL OR media_path IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS messages_conv_created_idx
  ON public.messages (conversation_id, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS messages_reply_to_idx
  ON public.messages (reply_to_message_id)
  WHERE reply_to_message_id IS NOT NULL;

-- 2. Message reactions table
CREATE TABLE IF NOT EXISTS public.message_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  emoji text NOT NULL CHECK (char_length(emoji) BETWEEN 1 AND 16),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT message_reactions_unique UNIQUE (message_id, user_id, emoji)
);

CREATE INDEX IF NOT EXISTS message_reactions_msg_idx
  ON public.message_reactions (message_id);

-- Ensure Realtime DELETE events include message_id, user_id, and emoji in payload.old
ALTER TABLE public.message_reactions REPLICA IDENTITY FULL;

-- 3. Triggers on messages
DROP TRIGGER IF EXISTS messages_set_updated_at ON public.messages;
CREATE TRIGGER messages_set_updated_at
  BEFORE UPDATE ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Validate that reply_to_message_id belongs to the same conversation
CREATE OR REPLACE FUNCTION public.validate_message_reply_same_conversation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_parent_conversation_id uuid;
BEGIN
  IF NEW.reply_to_message_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.reply_to_message_id = NEW.id THEN
    RAISE EXCEPTION 'A message cannot reply to itself'
      USING ERRCODE = '23514';
  END IF;

  SELECT conversation_id
  INTO v_parent_conversation_id
  FROM public.messages
  WHERE id = NEW.reply_to_message_id;

  IF NOT FOUND OR v_parent_conversation_id IS DISTINCT FROM NEW.conversation_id THEN
    RAISE EXCEPTION 'Reply target must belong to the same conversation'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS messages_validate_reply_same_conversation ON public.messages;
CREATE TRIGGER messages_validate_reply_same_conversation
  BEFORE INSERT OR UPDATE OF reply_to_message_id, conversation_id ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_message_reply_same_conversation();

-- Bump conversations.last_message_at whenever a message is inserted
-- Runs as SECURITY DEFINER so non-admin members can trigger sidebar reordering
CREATE OR REPLACE FUNCTION public.bump_conversation_last_message_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.conversations
  SET last_message_at = GREATEST(last_message_at, NEW.created_at)
  WHERE id = NEW.conversation_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS messages_bump_conversation_last_message_at ON public.messages;
CREATE TRIGGER messages_bump_conversation_last_message_at
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.bump_conversation_last_message_at();

-- Extend protect_immutable_columns() to guard messages.conversation_id and messages.sender_id
CREATE OR REPLACE FUNCTION public.protect_immutable_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_setting('tsika.trusted_rpc', true) = '1' THEN
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'conversations' THEN
    IF NEW.type IS DISTINCT FROM OLD.type THEN
      RAISE EXCEPTION 'Cannot modify conversation type' USING ERRCODE = '42501';
    END IF;
    IF NEW.direct_pair_key IS DISTINCT FROM OLD.direct_pair_key THEN
      RAISE EXCEPTION 'Cannot modify direct_pair_key' USING ERRCODE = '42501';
    END IF;
    IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
      RAISE EXCEPTION 'Cannot modify created_by' USING ERRCODE = '42501';
    END IF;
  ELSIF TG_TABLE_NAME = 'conversation_members' THEN
    IF NEW.conversation_id IS DISTINCT FROM OLD.conversation_id THEN
      RAISE EXCEPTION 'Cannot modify conversation_id' USING ERRCODE = '42501';
    END IF;
    IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Cannot modify user_id' USING ERRCODE = '42501';
    END IF;
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Role changes must use update_member_role RPC' USING ERRCODE = '42501';
    END IF;
    IF NEW.joined_at IS DISTINCT FROM OLD.joined_at THEN
      RAISE EXCEPTION 'Cannot modify joined_at' USING ERRCODE = '42501';
    END IF;
  ELSIF TG_TABLE_NAME = 'messages' THEN
    IF NEW.conversation_id IS DISTINCT FROM OLD.conversation_id THEN
      RAISE EXCEPTION 'Cannot modify message conversation_id' USING ERRCODE = '42501';
    END IF;
    IF NEW.sender_id IS DISTINCT FROM OLD.sender_id THEN
      RAISE EXCEPTION 'Cannot modify message sender_id' USING ERRCODE = '42501';
    END IF;
    IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Cannot modify message created_at' USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS messages_protect_immutable_columns ON public.messages;
CREATE TRIGGER messages_protect_immutable_columns
  BEFORE UPDATE ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_immutable_columns();

-- 4. Row Level Security & Grants
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_reactions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.messages TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.message_reactions TO authenticated;

-- messages policies
DROP POLICY IF EXISTS "messages_select_member" ON public.messages;
CREATE POLICY "messages_select_member"
  ON public.messages
  FOR SELECT
  TO authenticated
  USING (public.is_conversation_member(conversation_id, auth.uid()));

DROP POLICY IF EXISTS "messages_insert_member_sender" ON public.messages;
CREATE POLICY "messages_insert_member_sender"
  ON public.messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND public.is_conversation_member(conversation_id, auth.uid())
  );

DROP POLICY IF EXISTS "messages_update_own_member" ON public.messages;
CREATE POLICY "messages_update_own_member"
  ON public.messages
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = sender_id
    AND public.is_conversation_member(conversation_id, auth.uid())
  )
  WITH CHECK (
    auth.uid() = sender_id
    AND public.is_conversation_member(conversation_id, auth.uid())
  );

-- message_reactions policies
DROP POLICY IF EXISTS "message_reactions_select_member" ON public.message_reactions;
CREATE POLICY "message_reactions_select_member"
  ON public.message_reactions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.messages m
      WHERE m.id = message_id
        AND public.is_conversation_member(m.conversation_id, auth.uid())
    )
  );

DROP POLICY IF EXISTS "message_reactions_insert_own_member" ON public.message_reactions;
CREATE POLICY "message_reactions_insert_own_member"
  ON public.message_reactions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1
      FROM public.messages m
      WHERE m.id = message_id
        AND public.is_conversation_member(m.conversation_id, auth.uid())
    )
  );

DROP POLICY IF EXISTS "message_reactions_delete_own_member" ON public.message_reactions;
CREATE POLICY "message_reactions_delete_own_member"
  ON public.message_reactions
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1
      FROM public.messages m
      WHERE m.id = message_id
        AND public.is_conversation_member(m.conversation_id, auth.uid())
    )
  );

-- 5. Enable Supabase Realtime for messages and message_reactions
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'message_reactions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.message_reactions;
  END IF;
END
$$;
