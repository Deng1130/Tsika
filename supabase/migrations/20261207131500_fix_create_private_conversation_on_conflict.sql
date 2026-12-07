-- Fix ON CONFLICT target in create_private_conversation to match the
-- partial unique index conversations_direct_pair_key_uidx (WHERE direct_pair_key IS NOT NULL).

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
