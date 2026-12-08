"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  fetchMessageById,
  fetchMessagesPage,
  fetchMessagesSince,
  sendMessage as sendMessageService,
  softDeleteMessage as softDeleteMessageService,
  toggleReaction as toggleReactionService,
} from "@/services/message.service";
import type {
  ConversationMemberWithProfile,
  MessageCursor,
  MessageReactionItem,
  MessageReactionRow,
  MessageRow,
  MessageWithRelations,
} from "@/types/chat";
import type { PublicProfile } from "@/types/profile";

function sortMessagesChronologically(
  list: MessageWithRelations[]
): MessageWithRelations[] {
  return [...list].sort((a, b) => {
    const timeDiff =
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    if (timeDiff !== 0) return timeDiff;
    return a.id.localeCompare(b.id);
  });
}

function upsertMessage(
  list: MessageWithRelations[],
  incoming: MessageWithRelations
): MessageWithRelations[] {
  const existingIndex = list.findIndex((m) => m.id === incoming.id);
  if (existingIndex !== -1) {
    const next = [...list];
    const existing = next[existingIndex];
    next[existingIndex] = {
      ...incoming,
      // Preserve reactions if incoming didn't re-fetch them or merge cleanly
      reactions:
        incoming.reactions.length > 0 || existing.reactions.length === 0
          ? incoming.reactions
          : existing.reactions,
      optimisticStatus: undefined,
    };
    return next;
  }
  return sortMessagesChronologically([...list, incoming]);
}

interface UseRealtimeMessagesOptions {
  conversationId: string;
  currentUserId: string;
  members: ConversationMemberWithProfile[];
}

export function useRealtimeMessages({
  conversationId,
  currentUserId,
  members,
}: UseRealtimeMessagesOptions) {
  const [prevConversationId, setPrevConversationId] = useState(conversationId);
  const [messages, setMessages] = useState<MessageWithRelations[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<MessageCursor | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (conversationId !== prevConversationId) {
    setPrevConversationId(conversationId);
    setLoadingInitial(true);
    setError(null);
    setMessages([]);
    setHasMore(false);
    setNextCursor(null);
  }

  const messagesRef = useRef<MessageWithRelations[]>(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const memberProfilesMap = useMemo(() => {
    const map = new Map<string, PublicProfile>();
    for (const member of members) {
      if (member.profile) {
        map.set(member.user_id, member.profile);
      }
    }
    return map;
  }, [members]);

  const memberProfilesRef = useRef(memberProfilesMap);
  useEffect(() => {
    memberProfilesRef.current = memberProfilesMap;
  }, [memberProfilesMap]);

  // Initial page load
  useEffect(() => {
    let active = true;
    const supabase = createClient();

    void fetchMessagesPage(supabase, conversationId, null, 30)
      .then((page) => {
        if (!active) return;
        setMessages(page.messages);
        setHasMore(page.hasMore);
        setNextCursor(page.nextCursor);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg =
          err instanceof Error ? err.message : "Failed to load messages.";
        setError(msg);
      })
      .finally(() => {
        if (active) setLoadingInitial(false);
      });

    return () => {
      active = false;
    };
  }, [conversationId]);

  const catchUpMessages = useCallback(async () => {
    const current = messagesRef.current;
    const latestPersisted = [...current]
      .reverse()
      .find((m) => !m.id.startsWith("temp-"));
    const supabase = createClient();

    try {
      if (!latestPersisted) {
        const page = await fetchMessagesPage(supabase, conversationId, null, 30);
        setMessages(page.messages);
        setHasMore(page.hasMore);
        setNextCursor(page.nextCursor);
        return;
      }

      const newer = await fetchMessagesSince(
        supabase,
        conversationId,
        latestPersisted.created_at
      );
      if (newer.length > 0) {
        setMessages((prev) => {
          let next = prev;
          for (const item of newer) {
            next = upsertMessage(next, item);
          }
          return next;
        });
      }
    } catch {
      // Transient catch-up failures are non-fatal
    }
  }, [conversationId]);

  // Realtime subscription for messages & message_reactions + visibility catch-up
  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`conv:${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        async (payload) => {
          const row = payload.new as MessageRow;
          // If already present (e.g. from optimistic reconciliation), skip fetch
          if (messagesRef.current.some((m) => m.id === row.id)) {
            return;
          }

          try {
            const hydrated = await fetchMessageById(supabase, row.id);
            if (hydrated) {
              setMessages((prev) => upsertMessage(prev, hydrated));
            }
          } catch {
            // Fallback with local member map if fetch fails
            const fallback: MessageWithRelations = {
              ...row,
              sender: row.sender_id
                ? memberProfilesRef.current.get(row.sender_id) ?? null
                : null,
              reply_to: null,
              reactions: [],
            };
            setMessages((prev) => upsertMessage(prev, fallback));
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const updated = payload.new as MessageRow;
          setMessages((prev) =>
            prev.map((m) => {
              let next = m;
              if (m.id === updated.id) {
                next = {
                  ...m,
                  content: updated.content,
                  deleted_at: updated.deleted_at,
                  updated_at: updated.updated_at,
                };
              }
              if (next.reply_to && next.reply_to.id === updated.id) {
                next = {
                  ...next,
                  reply_to: {
                    ...next.reply_to,
                    content: updated.content,
                    deleted_at: updated.deleted_at,
                  },
                };
              }
              return next;
            })
          );
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "message_reactions",
        },
        (payload) => {
          const reaction = payload.new as MessageReactionRow;
          const targetExists = messagesRef.current.some(
            (m) => m.id === reaction.message_id
          );
          if (!targetExists) return;

          const item: MessageReactionItem = {
            ...reaction,
            user: memberProfilesRef.current.get(reaction.user_id) ?? null,
          };

          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== reaction.message_id) return m;
              // Replace any matching optimistic reaction or skip duplicate id
              const filtered = m.reactions.filter(
                (r) =>
                  r.id !== reaction.id &&
                  !(
                    r.id.startsWith("temp-reaction-") &&
                    r.user_id === reaction.user_id &&
                    r.emoji === reaction.emoji
                  )
              );
              return {
                ...m,
                reactions: [...filtered, item],
              };
            })
          );
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "message_reactions",
        },
        (payload) => {
          const oldReaction = payload.old as Partial<MessageReactionRow>;
          if (!oldReaction.id && !oldReaction.message_id) return;

          setMessages((prev) =>
            prev.map((m) => {
              if (
                oldReaction.message_id &&
                m.id !== oldReaction.message_id
              ) {
                return m;
              }
              const nextReactions = m.reactions.filter((r) => {
                if (oldReaction.id && r.id === oldReaction.id) return false;
                if (
                  oldReaction.user_id &&
                  oldReaction.emoji &&
                  r.user_id === oldReaction.user_id &&
                  r.emoji === oldReaction.emoji
                ) {
                  return false;
                }
                return true;
              });
              if (nextReactions.length === m.reactions.length) return m;
              return { ...m, reactions: nextReactions };
            })
          );
        }
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          void catchUpMessages();
        }
      });

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void catchUpMessages();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      void supabase.removeChannel(channel);
    };
  }, [conversationId, catchUpMessages]);

  const loadOlderMessages = useCallback(async () => {
    if (loadingOlder || !hasMore || !nextCursor) return;

    setLoadingOlder(true);
    const supabase = createClient();
    try {
      const page = await fetchMessagesPage(
        supabase,
        conversationId,
        nextCursor,
        30
      );
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const olderUnique = page.messages.filter((m) => !existingIds.has(m.id));
        return [...olderUnique, ...prev];
      });
      setHasMore(page.hasMore);
      setNextCursor(page.nextCursor);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to load older messages.";
      toast.error(msg);
    } finally {
      setLoadingOlder(false);
    }
  }, [conversationId, hasMore, loadingOlder, nextCursor]);

  const sendMessage = useCallback(
    async (content: string, replyTo?: MessageWithRelations | null) => {
      const trimmed = content.trim();
      if (!trimmed) return;

      const tempId = `temp-${crypto.randomUUID()}`;
      const nowIso = new Date().toISOString();

      const optimistic: MessageWithRelations = {
        id: tempId,
        conversation_id: conversationId,
        sender_id: currentUserId,
        reply_to_message_id: replyTo?.id ?? null,
        content: trimmed,
        message_type: "text",
        media_path: null,
        media_mime_type: null,
        media_size_bytes: null,
        created_at: nowIso,
        updated_at: nowIso,
        deleted_at: null,
        sender: memberProfilesRef.current.get(currentUserId) ?? null,
        reply_to: replyTo
          ? {
              id: replyTo.id,
              sender_id: replyTo.sender_id,
              content: replyTo.content,
              message_type: replyTo.message_type,
              deleted_at: replyTo.deleted_at,
              sender: replyTo.sender,
            }
          : null,
        reactions: [],
        optimisticStatus: "sending",
      };

      setMessages((prev) => [...prev, optimistic]);

      const supabase = createClient();
      try {
        const persisted = await sendMessageService(supabase, {
          conversationId,
          content: trimmed,
          replyToMessageId: replyTo?.id ?? null,
        });

        setMessages((prev) => {
          const withoutTemp = prev.filter((m) => m.id !== tempId);
          return upsertMessage(withoutTemp, persisted);
        });
      } catch (err: unknown) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempId ? { ...m, optimisticStatus: "failed" } : m
          )
        );
        const msg =
          err instanceof Error ? err.message : "Failed to send message.";
        toast.error(msg);
        throw err;
      }
    },
    [conversationId, currentUserId]
  );

  const dismissFailedMessage = useCallback((tempId: string) => {
    setMessages((prev) => prev.filter((m) => m.id !== tempId));
  }, []);

  const softDeleteMessage = useCallback(async (messageId: string) => {
    const previous = messagesRef.current.find((m) => m.id === messageId);
    if (!previous) return;

    const optimisticDeletedAt = new Date().toISOString();
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, deleted_at: optimisticDeletedAt } : m
      )
    );

    const supabase = createClient();
    try {
      await softDeleteMessageService(supabase, messageId);
    } catch (err: unknown) {
      // Revert on failure
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, deleted_at: previous.deleted_at } : m
        )
      );
      const msg =
        err instanceof Error ? err.message : "Failed to delete message.";
      toast.error(msg);
    }
  }, []);

  const toggleReaction = useCallback(
    async (messageId: string, emoji: string) => {
      const target = messagesRef.current.find((m) => m.id === messageId);
      if (!target || target.id.startsWith("temp-")) return;

      const existing = target.reactions.find(
        (r) => r.user_id === currentUserId && r.emoji === emoji
      );

      // Optimistic update
      if (existing) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  reactions: m.reactions.filter((r) => r.id !== existing.id),
                }
              : m
          )
        );
      } else {
        const tempReaction: MessageReactionItem = {
          id: `temp-reaction-${crypto.randomUUID()}`,
          message_id: messageId,
          user_id: currentUserId,
          emoji,
          created_at: new Date().toISOString(),
          user: memberProfilesRef.current.get(currentUserId) ?? null,
        };
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? { ...m, reactions: [...m.reactions, tempReaction] }
              : m
          )
        );
      }

      const supabase = createClient();
      try {
        const result = await toggleReactionService(supabase, messageId, emoji);
        if (result.action === "added") {
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== messageId) return m;
              const cleaned = m.reactions.filter(
                (r) =>
                  r.id !== result.reaction.id &&
                  !(
                    r.id.startsWith("temp-reaction-") &&
                    r.user_id === currentUserId &&
                    r.emoji === emoji
                  )
              );
              return {
                ...m,
                reactions: [
                  ...cleaned,
                  {
                    ...result.reaction,
                    user: memberProfilesRef.current.get(currentUserId) ?? null,
                  },
                ],
              };
            })
          );
        }
      } catch (err: unknown) {
        // Revert optimistic state
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId ? { ...m, reactions: target.reactions } : m
          )
        );
        const msg =
          err instanceof Error ? err.message : "Failed to update reaction.";
        toast.error(msg);
      }
    },
    [currentUserId]
  );

  const registerSentMessage = useCallback((message: MessageWithRelations) => {
    setMessages((prev) => upsertMessage(prev, message));
  }, []);

  return {
    messages,
    loadingInitial,
    loadingOlder,
    hasMore,
    error,
    loadOlderMessages,
    sendMessage,
    registerSentMessage,
    dismissFailedMessage,
    softDeleteMessage,
    toggleReaction,
  };
}
