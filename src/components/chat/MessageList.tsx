"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, Loader2, MessageSquareText } from "lucide-react";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSignedMediaUrls } from "@/hooks/useSignedMediaUrls";
import type { MessageWithRelations } from "@/types/chat";

interface MessageListProps {
  messages: MessageWithRelations[];
  currentUserId: string;
  isGroup: boolean;
  loadingInitial: boolean;
  loadingOlder: boolean;
  hasMore: boolean;
  error: string | null;
  onLoadOlder: () => Promise<void>;
  onReply: (message: MessageWithRelations) => void;
  onToggleReaction: (messageId: string, emoji: string) => void;
  onSoftDelete: (messageId: string) => void;
  onDismissFailed: (tempId: string) => void;
}

const GROUPING_WINDOW_MS = 5 * 60 * 1000;

export function MessageList({
  messages,
  currentUserId,
  isGroup,
  loadingInitial,
  loadingOlder,
  hasMore,
  error,
  onLoadOlder,
  onReply,
  onToggleReaction,
  onSoftDelete,
  onDismissFailed,
}: MessageListProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prevScrollHeightRef = useRef<number>(0);
  const isPrependingRef = useRef<boolean>(false);
  const initialScrolledRef = useRef<boolean>(false);
  const prevLastMessageIdRef = useRef<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const mediaPaths = useMemo(
    () =>
      messages
        .filter((m) => !m.deleted_at && Boolean(m.media_path))
        .map((m) => m.media_path as string),
    [messages]
  );
  const { urlsByPath, loadingPaths, refreshSignedUrl } =
    useSignedMediaUrls(mediaPaths);

  // Preserve scroll position when older messages are prepended
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (isPrependingRef.current) {
      const delta = container.scrollHeight - prevScrollHeightRef.current;
      container.scrollTop += delta;
      isPrependingRef.current = false;
      return;
    }

    const lastMessage = messages[messages.length - 1];
    const lastId = lastMessage?.id ?? null;

    if (!loadingInitial && messages.length > 0 && !initialScrolledRef.current) {
      container.scrollTop = container.scrollHeight;
      initialScrolledRef.current = true;
      prevLastMessageIdRef.current = lastId;
      return;
    }

    if (lastId && lastId !== prevLastMessageIdRef.current) {
      const distanceFromBottom =
        container.scrollHeight - container.scrollTop - container.clientHeight;
      const isNearBottom = distanceFromBottom < 140;
      const isOwnSend = lastMessage?.sender_id === currentUserId;

      if (isNearBottom || isOwnSend) {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: "smooth",
        });
      }
      prevLastMessageIdRef.current = lastId;
    }
  }, [messages, loadingInitial, currentUserId]);

  // Reset initial scroll state when messages are cleared (e.g. switching conversations)
  useEffect(() => {
    if (loadingInitial) {
      initialScrolledRef.current = false;
      prevLastMessageIdRef.current = null;
    }
  }, [loadingInitial]);

  const handleLoadOlderClick = async () => {
    const container = containerRef.current;
    if (container) {
      prevScrollHeightRef.current = container.scrollHeight;
      isPrependingRef.current = true;
    }
    await onLoadOlder();
  };

  const handleJumpToMessage = useCallback((messageId: string) => {
    const el = document.getElementById(`msg-${messageId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedId(messageId);
    window.setTimeout(() => {
      setHighlightedId((prev) => (prev === messageId ? null : prev));
    }, 1500);
  }, []);

  if (loadingInitial) {
    return (
      <div className="flex flex-1 flex-col justify-end gap-4 overflow-hidden p-4">
        <div className="flex items-start gap-2">
          <Skeleton className="size-7 rounded-full" />
          <Skeleton className="h-12 w-52 rounded-2xl" />
        </div>
        <div className="flex justify-end">
          <Skeleton className="h-10 w-44 rounded-2xl" />
        </div>
        <div className="flex items-start gap-2">
          <Skeleton className="size-7 rounded-full" />
          <Skeleton className="h-16 w-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-center">
        <p className="text-sm text-destructive">{error}</p>
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
        <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <MessageSquareText className="size-6" />
        </div>
        <p className="text-sm font-medium">No messages yet</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Say hello to start the conversation.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-y-auto py-4"
      role="log"
      aria-live="polite"
      aria-label="Conversation messages"
    >
      {hasMore && (
        <div className="mb-3 flex justify-center px-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleLoadOlderClick()}
            disabled={loadingOlder}
            className="rounded-full text-xs"
          >
            {loadingOlder ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Loading older...
              </>
            ) : (
              <>
                <ArrowUp className="size-3.5" />
                Load older messages
              </>
            )}
          </Button>
        </div>
      )}

      <div className="flex flex-col pb-2">
        {messages.map((message, index) => {
          const prev = index > 0 ? messages[index - 1] : null;
          const timeDiff = prev
            ? new Date(message.created_at).getTime() -
              new Date(prev.created_at).getTime()
            : Infinity;
          const showSenderHeader =
            !prev ||
            prev.sender_id !== message.sender_id ||
            timeDiff > GROUPING_WINDOW_MS;

          return (
            <MessageBubble
              key={message.id}
              message={message}
              currentUserId={currentUserId}
              isGroup={isGroup}
              showSenderHeader={showSenderHeader}
              isHighlighted={highlightedId === message.id}
              signedMediaUrl={
                message.media_path ? urlsByPath[message.media_path] : undefined
              }
              mediaLoading={
                message.media_path
                  ? Boolean(loadingPaths[message.media_path])
                  : false
              }
              onRefreshMediaUrl={refreshSignedUrl}
              onReply={onReply}
              onToggleReaction={onToggleReaction}
              onSoftDelete={onSoftDelete}
              onDismissFailed={onDismissFailed}
              onJumpToMessage={handleJumpToMessage}
            />
          );
        })}
      </div>
    </div>
  );
}
