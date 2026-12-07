"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { listUserConversations } from "@/services/conversation.service";
import type { ConversationSummary } from "@/types/chat";

export function useConversationsInbox(
  userId: string,
  initialConversations: ConversationSummary[]
) {
  const [prevInitial, setPrevInitial] =
    useState<ConversationSummary[]>(initialConversations);
  const [conversations, setConversations] =
    useState<ConversationSummary[]>(initialConversations);
  const [loading, setLoading] = useState(false);

  if (initialConversations !== prevInitial) {
    setPrevInitial(initialConversations);
    setConversations(initialConversations);
  }

  const refresh = useCallback(async () => {
    const supabase = createClient();
    setLoading(true);
    try {
      const updated = await listUserConversations(supabase, userId);
      setConversations(updated);
    } catch {
      // Keep existing list on transient network error
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`inbox:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "conversations",
        },
        () => {
          void refresh();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "conversation_members",
          filter: `user_id=eq.${userId}`,
        },
        () => {
          void refresh();
        }
      )
      .subscribe();

    const handleFocus = () => {
      void refresh();
    };
    window.addEventListener("focus", handleFocus);

    return () => {
      window.removeEventListener("focus", handleFocus);
      void supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  return {
    conversations,
    loading,
    refresh,
  };
}
