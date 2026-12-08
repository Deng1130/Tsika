"use client";

import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { normalizeConversationTheme } from "@/lib/themes";
import { upsertConversationTheme } from "@/services/conversation.service";
import type { ConversationTheme } from "@/types/chat";

interface UseConversationThemeOptions {
  conversationId: string;
  userId: string;
  initialTheme: ConversationTheme;
  onThemeUpdated?: (conversationId: string, theme: ConversationTheme) => void;
}

export function useConversationTheme({
  conversationId,
  userId,
  initialTheme,
  onThemeUpdated,
}: UseConversationThemeOptions) {
  const supabase = useMemo(() => createClient(), []);
  const normalizedInitial = normalizeConversationTheme(initialTheme);
  const syncKey = `${conversationId}:${normalizedInitial}`;
  const [prevSyncKey, setPrevSyncKey] = useState(syncKey);
  const [theme, setTheme] = useState<ConversationTheme>(normalizedInitial);
  const [isSaving, setIsSaving] = useState(false);

  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    setTheme(normalizedInitial);
  }

  const selectTheme = useCallback(
    async (nextTheme: ConversationTheme) => {
      const normalizedNext = normalizeConversationTheme(nextTheme);
      if (normalizedNext === theme) {
        return;
      }

      const previousTheme = theme;

      // Optimistic update for instant visual feedback
      setTheme(normalizedNext);
      onThemeUpdated?.(conversationId, normalizedNext);
      setIsSaving(true);

      try {
        await upsertConversationTheme(
          supabase,
          conversationId,
          userId,
          normalizedNext
        );
      } catch (err) {
        // Roll back on failure
        setTheme(previousTheme);
        onThemeUpdated?.(conversationId, previousTheme);
        toast.error(
          err instanceof Error
            ? err.message
            : "Could not save conversation theme. Please try again."
        );
      } finally {
        setIsSaving(false);
      }
    },
    [conversationId, onThemeUpdated, supabase, theme, userId]
  );

  return {
    theme,
    isSaving,
    selectTheme,
  };
}
