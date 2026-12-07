-- Phase 03: Authentication, User Profiles & Username System
-- Creates public.profiles, username uniqueness index, auth triggers,
-- username availability & search RPCs, RLS policies, and avatars Storage bucket.

-- 1. public.profiles (never stores email)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text CHECK (username IS NULL OR username ~ '^[a-zA-Z0-9_]{3,24}$'),
  display_name text CHECK (
    display_name IS NULL
    OR char_length(trim(display_name)) BETWEEN 1 AND 50
  ),
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Case-insensitive unique username index (allows NULL until onboarding)
CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_uidx
  ON public.profiles (lower(username))
  WHERE username IS NOT NULL;

-- 2. updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_set_updated_at ON public.profiles;
CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 3. Auto-create profile row when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_raw_username text;
  v_username text;
  v_raw_display_name text;
  v_display_name text;
  v_avatar_url text;
BEGIN
  v_raw_username := NULLIF(trim(NEW.raw_user_meta_data->>'username'), '');
  IF v_raw_username IS NOT NULL AND v_raw_username ~ '^[a-zA-Z0-9_]{3,24}$' THEN
    v_username := v_raw_username;
  ELSE
    -- Never derive a username from email; OAuth users complete /onboarding/username.
    v_username := NULL;
  END IF;

  v_raw_display_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'display_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data->>'name'), '')
  );
  IF v_raw_display_name IS NOT NULL THEN
    v_display_name := left(v_raw_display_name, 50);
  END IF;

  v_avatar_url := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'avatar_url'), ''),
    NULLIF(trim(NEW.raw_user_meta_data->>'picture'), '')
  );

  INSERT INTO public.profiles (id, username, display_name, avatar_url)
  VALUES (NEW.id, v_username, v_display_name, v_avatar_url)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 4. RPC: Check case-insensitive username availability (returns boolean only)
CREATE OR REPLACE FUNCTION public.check_username_available(p_username text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_trimmed text;
BEGIN
  v_trimmed := trim(COALESCE(p_username, ''));
  IF v_trimmed !~ '^[a-zA-Z0-9_]{3,24}$' THEN
    RETURN false;
  END IF;

  RETURN NOT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE lower(username) = lower(v_trimmed)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_username_available(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_username_available(text) TO anon, authenticated;

-- 5. RPC: Username-only user discovery (excludes caller, NULL usernames, and email)
CREATE OR REPLACE FUNCTION public.search_users_by_username(p_query text)
RETURNS TABLE (
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_query text;
  v_escaped text;
  v_pattern text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN;
  END IF;

  v_query := ltrim(trim(COALESCE(p_query, '')), '@');
  IF char_length(v_query) < 2 THEN
    RETURN;
  END IF;

  -- Escape LIKE wildcards so '_' in usernames is matched literally.
  v_escaped := replace(replace(replace(v_query, '\', '\\'), '%', '\%'), '_', '\_');
  IF char_length(v_query) >= 3 THEN
    v_pattern := '%' || v_escaped || '%';
  ELSE
    v_pattern := v_escaped || '%';
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    p.username,
    p.display_name,
    p.avatar_url,
    p.created_at
  FROM public.profiles AS p
  WHERE p.username IS NOT NULL
    AND p.id <> auth.uid()
    AND p.username ILIKE v_pattern ESCAPE '\'
  ORDER BY
    (p.username ILIKE (v_escaped || '%') ESCAPE '\') DESC,
    lower(p.username) ASC
  LIMIT 20;
END;
$$;

REVOKE ALL ON FUNCTION public.search_users_by_username(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_users_by_username(text) TO authenticated;

-- 6. Row Level Security for public.profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can read onboarded or own profiles" ON public.profiles;
CREATE POLICY "Authenticated users can read onboarded or own profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (username IS NOT NULL OR id = auth.uid());

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 7. Avatars Storage Bucket (5 MiB limit, images only) & Policies
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Avatar images are publicly readable" ON storage.objects;
CREATE POLICY "Avatar images are publicly readable"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Users can upload own avatar" ON storage.objects;
CREATE POLICY "Users can upload own avatar"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can update own avatar" ON storage.objects;
CREATE POLICY "Users can update own avatar"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can delete own avatar" ON storage.objects;
CREATE POLICY "Users can delete own avatar"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
