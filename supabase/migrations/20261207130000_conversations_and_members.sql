-- Phase 04: Conversation Management and Database Foundation
-- Creates public.conversations, public.conversation_members, SECURITY DEFINER RLS helpers,
-- column immutability triggers, atomic 1:1 & group RPCs, RLS & group avatar storage policies,
-- and enables Supabase Realtime for conversations & conversation_members.

-- 1. public.conversations
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('private', 'group')),
  name text,
  avatar_url text,
  direct_pair_key text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conversations_type_fields_check CHECK (
    (
      type = 'private'
      AND name IS NULL
      AND avatar_url IS NULL
      AND direct_pair_key IS NOT NULL
    )
    OR (
      type = 'group'
      AND name IS NOT NULL
      AND char_length(trim(name)) BETWEEN 1 AND 80
      AND direct_pair_key IS NULL
    )
  )
);

-- Prevents duplicate 1-on-1 conversations even under concurrent requests
CREATE UNIQUE INDEX IF NOT EXISTS conversations_direct_pair_key_uidx
  ON public.conversations (direct_pair_key)
  WHERE direct_pair_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS conversations_last_message_at_idx
  ON public.conversations (last_message_at DESC);

DROP TRIGGER IF EXISTS conversations_set_updated_at ON public.conversations;
CREATE TRIGGER conversations_set_updated_at
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 2. public.conversation_members
CREATE TABLE IF NOT EXISTS public.conversation_members (
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS conversation_members_user_idx
  ON public.conversation_members (user_id, conversation_id);

-- 3. SECURITY DEFINER RLS helpers (prevents 42P17 infinite recursion)
CREATE OR REPLACE FUNCTION public.is_conversation_member(
  p_conversation_id uuid,
  p_user_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_members
    WHERE conversation_id = p_conversation_id
      AND user_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.is_conversation_admin(
  p_conversation_id uuid,
  p_user_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_members
    WHERE conversation_id = p_conversation_id
      AND user_id = p_user_id
      AND role IN ('owner', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_conversation_owner(
  p_conversation_id uuid,
  p_user_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_members
    WHERE conversation_id = p_conversation_id
      AND user_id = p_user_id
      AND role = 'owner'
  );
$$;

REVOKE ALL ON FUNCTION public.is_conversation_member(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_conversation_admin(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_conversation_owner(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_conversation_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_conversation_admin(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_conversation_owner(uuid, uuid) TO authenticated;

-- 4. Column immutability trigger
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
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS conversations_protect_immutable_columns ON public.conversations;
CREATE TRIGGER conversations_protect_immutable_columns
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_immutable_columns();

DROP TRIGGER IF EXISTS conversation_members_protect_immutable_columns ON public.conversation_members;
CREATE TRIGGER conversation_members_protect_immutable_columns
  BEFORE UPDATE ON public.conversation_members
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_immutable_columns();

-- 5. Atomic RPCs

-- 5a. Create or resume a 1:1 private conversation
CREATE OR REPLACE FUNCTION public.create_private_conversation(target_user_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_pair_key text;
  v_conversation_id uuid;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF target_user_id IS NULL OR target_user_id = v_caller_id THEN
    RAISE EXCEPTION 'Cannot create a private conversation with yourself' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = target_user_id
      AND username IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Target user not found or not onboarded' USING ERRCODE = 'P0002';
  END IF;

  v_pair_key := LEAST(v_caller_id, target_user_id)::text || ':' || GREATEST(v_caller_id, target_user_id)::text;

  INSERT INTO public.conversations (type, direct_pair_key, created_by)
  VALUES ('private', v_pair_key, v_caller_id)
  ON CONFLICT (direct_pair_key) WHERE direct_pair_key IS NOT NULL DO NOTHING
  RETURNING id INTO v_conversation_id;

  IF v_conversation_id IS NULL THEN
    SELECT id INTO v_conversation_id
    FROM public.conversations
    WHERE direct_pair_key = v_pair_key;
  END IF;

  INSERT INTO public.conversation_members (conversation_id, user_id, role)
  VALUES
    (v_conversation_id, v_caller_id, 'member'),
    (v_conversation_id, target_user_id, 'member')
  ON CONFLICT (conversation_id, user_id) DO NOTHING;

  RETURN v_conversation_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_private_conversation(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_private_conversation(uuid) TO authenticated;

-- 5b. Create a group conversation atomically
CREATE OR REPLACE FUNCTION public.create_group_conversation(
  group_name text,
  member_ids uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_clean_name text;
  v_conversation_id uuid;
  v_valid_member_ids uuid[];
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  v_clean_name := trim(COALESCE(group_name, ''));
  IF char_length(v_clean_name) < 1 OR char_length(v_clean_name) > 80 THEN
    RAISE EXCEPTION 'Group name must be between 1 and 80 characters' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(array_agg(DISTINCT p.id), ARRAY[]::uuid[])
  INTO v_valid_member_ids
  FROM public.profiles AS p
  WHERE p.id = ANY(COALESCE(member_ids, ARRAY[]::uuid[]))
    AND p.id <> v_caller_id
    AND p.username IS NOT NULL;

  IF cardinality(v_valid_member_ids) < 1 THEN
    RAISE EXCEPTION 'Select at least one valid participant' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.conversations (type, name, created_by)
  VALUES ('group', v_clean_name, v_caller_id)
  RETURNING id INTO v_conversation_id;

  INSERT INTO public.conversation_members (conversation_id, user_id, role)
  VALUES (v_conversation_id, v_caller_id, 'owner');

  INSERT INTO public.conversation_members (conversation_id, user_id, role)
  SELECT v_conversation_id, m_id, 'member'
  FROM unnest(v_valid_member_ids) AS m_id
  ON CONFLICT (conversation_id, user_id) DO NOTHING;

  RETURN v_conversation_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_group_conversation(text, uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_group_conversation(text, uuid[]) TO authenticated;

-- 5c. Mark conversation read for caller
CREATE OR REPLACE FUNCTION public.mark_conversation_read(p_conversation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  UPDATE public.conversation_members
  SET last_read_at = now()
  WHERE conversation_id = p_conversation_id
    AND user_id = v_caller_id;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_conversation_read(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_conversation_read(uuid) TO authenticated;

-- 5d. Update member role (owner only; supports promote/demote and ownership transfer)
CREATE OR REPLACE FUNCTION public.update_member_role(
  p_conversation_id uuid,
  p_target_user_id uuid,
  p_new_role text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_conv_type text;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_new_role NOT IN ('owner', 'admin', 'member') THEN
    RAISE EXCEPTION 'Invalid role' USING ERRCODE = '22023';
  END IF;

  SELECT type INTO v_conv_type
  FROM public.conversations
  WHERE id = p_conversation_id;

  IF v_conv_type IS DISTINCT FROM 'group' THEN
    RAISE EXCEPTION 'Roles can only be updated in group conversations' USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_conversation_owner(p_conversation_id, v_caller_id) THEN
    RAISE EXCEPTION 'Only the group owner can change member roles' USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_conversation_member(p_conversation_id, p_target_user_id) THEN
    RAISE EXCEPTION 'Target user is not a member of this conversation' USING ERRCODE = 'P0002';
  END IF;

  IF p_target_user_id = v_caller_id AND p_new_role <> 'owner' THEN
    RAISE EXCEPTION 'Transfer ownership to another member before stepping down' USING ERRCODE = '42501';
  END IF;

  PERFORM set_config('tsika.trusted_rpc', '1', true);

  IF p_new_role = 'owner' AND p_target_user_id <> v_caller_id THEN
    UPDATE public.conversation_members
    SET role = 'owner'
    WHERE conversation_id = p_conversation_id
      AND user_id = p_target_user_id;

    UPDATE public.conversation_members
    SET role = 'admin'
    WHERE conversation_id = p_conversation_id
      AND user_id = v_caller_id;
  ELSE
    UPDATE public.conversation_members
    SET role = p_new_role
    WHERE conversation_id = p_conversation_id
      AND user_id = p_target_user_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.update_member_role(uuid, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_member_role(uuid, uuid, text) TO authenticated;

-- 6. Grants and Row Level Security
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.conversations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.conversation_members TO authenticated;

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;

-- public.conversations policies
DROP POLICY IF EXISTS "Members can read their conversations" ON public.conversations;
CREATE POLICY "Members can read their conversations"
  ON public.conversations
  FOR SELECT
  TO authenticated
  USING (public.is_conversation_member(id, auth.uid()));

DROP POLICY IF EXISTS "Group admins can update group conversations" ON public.conversations;
CREATE POLICY "Group admins can update group conversations"
  ON public.conversations
  FOR UPDATE
  TO authenticated
  USING (type = 'group' AND public.is_conversation_admin(id, auth.uid()))
  WITH CHECK (type = 'group' AND public.is_conversation_admin(id, auth.uid()));

DROP POLICY IF EXISTS "Group owners can delete group conversations" ON public.conversations;
CREATE POLICY "Group owners can delete group conversations"
  ON public.conversations
  FOR DELETE
  TO authenticated
  USING (type = 'group' AND public.is_conversation_owner(id, auth.uid()));

-- public.conversation_members policies
DROP POLICY IF EXISTS "Members can read conversation membership" ON public.conversation_members;
CREATE POLICY "Members can read conversation membership"
  ON public.conversation_members
  FOR SELECT
  TO authenticated
  USING (public.is_conversation_member(conversation_id, auth.uid()));

DROP POLICY IF EXISTS "Group admins can add members to group conversations" ON public.conversation_members;
CREATE POLICY "Group admins can add members to group conversations"
  ON public.conversation_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    role = 'member'
    AND EXISTS (
      SELECT 1
      FROM public.conversations AS c
      WHERE c.id = conversation_id
        AND c.type = 'group'
    )
    AND public.is_conversation_admin(conversation_id, auth.uid())
  );

DROP POLICY IF EXISTS "Members can update own last_read_at" ON public.conversation_members;
CREATE POLICY "Members can update own last_read_at"
  ON public.conversation_members
  FOR UPDATE
  TO authenticated
  USING (
    user_id = auth.uid()
    AND public.is_conversation_member(conversation_id, auth.uid())
  )
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_conversation_member(conversation_id, auth.uid())
  );

DROP POLICY IF EXISTS "Group members can leave or admins can remove lower-ranked members" ON public.conversation_members;
CREATE POLICY "Group members can leave or admins can remove lower-ranked members"
  ON public.conversation_members
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.conversations AS c
      WHERE c.id = conversation_id
        AND c.type = 'group'
    )
    AND (
      (user_id = auth.uid() AND role <> 'owner')
      OR (
        user_id <> auth.uid()
        AND (
          public.is_conversation_owner(conversation_id, auth.uid())
          OR (
            public.is_conversation_admin(conversation_id, auth.uid())
            AND role = 'member'
          )
        )
      )
    )
  );

-- 7. Group avatar storage policies on `avatars` bucket (avatars/group-{conversation_id}/...)
DROP POLICY IF EXISTS "Group admins can upload group avatar" ON storage.objects;
CREATE POLICY "Group admins can upload group avatar"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] ~ '^group-[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    AND public.is_conversation_admin(
      substring((storage.foldername(name))[1] FROM 7)::uuid,
      auth.uid()
    )
  );

DROP POLICY IF EXISTS "Group admins can update group avatar" ON storage.objects;
CREATE POLICY "Group admins can update group avatar"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] ~ '^group-[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    AND public.is_conversation_admin(
      substring((storage.foldername(name))[1] FROM 7)::uuid,
      auth.uid()
    )
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] ~ '^group-[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    AND public.is_conversation_admin(
      substring((storage.foldername(name))[1] FROM 7)::uuid,
      auth.uid()
    )
  );

DROP POLICY IF EXISTS "Group admins can delete group avatar" ON storage.objects;
CREATE POLICY "Group admins can delete group avatar"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] ~ '^group-[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    AND public.is_conversation_admin(
      substring((storage.foldername(name))[1] FROM 7)::uuid,
      auth.uid()
    )
  );

-- 8. Enable Supabase Realtime for conversations and conversation_members
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'conversations'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'conversation_members'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.conversation_members;
  END IF;
END
$$;
