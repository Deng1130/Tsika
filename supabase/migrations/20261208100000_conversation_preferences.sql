-- Phase 07: Per-User Per-Conversation Themes (conversation_preferences)

CREATE TABLE IF NOT EXISTS public.conversation_preferences (
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  theme text NOT NULL DEFAULT 'blue'
    CHECK (theme IN ('blue', 'purple', 'pink', 'green', 'orange', 'red')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS conversation_preferences_user_idx
  ON public.conversation_preferences (user_id, conversation_id);

DROP TRIGGER IF EXISTS conversation_preferences_set_updated_at ON public.conversation_preferences;
CREATE TRIGGER conversation_preferences_set_updated_at
  BEFORE UPDATE ON public.conversation_preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.conversation_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own conversation preferences" ON public.conversation_preferences;
CREATE POLICY "Users can read own conversation preferences"
  ON public.conversation_preferences
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    AND public.is_conversation_member(conversation_id, auth.uid())
  );

DROP POLICY IF EXISTS "Users can insert own conversation preferences" ON public.conversation_preferences;
CREATE POLICY "Users can insert own conversation preferences"
  ON public.conversation_preferences
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND public.is_conversation_member(conversation_id, auth.uid())
  );

DROP POLICY IF EXISTS "Users can update own conversation preferences" ON public.conversation_preferences;
CREATE POLICY "Users can update own conversation preferences"
  ON public.conversation_preferences
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = user_id
    AND public.is_conversation_member(conversation_id, auth.uid())
  )
  WITH CHECK (
    auth.uid() = user_id
    AND public.is_conversation_member(conversation_id, auth.uid())
  );

GRANT SELECT, INSERT, UPDATE ON TABLE public.conversation_preferences TO authenticated;
