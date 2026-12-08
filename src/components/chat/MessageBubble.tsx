"use client";

import { cn } from "cn";
import { Reply, Trash2, X } from "lucide-react";
import { ReactionBar } from "@/components/chat/ReactionBar";
import { ReactionPicker } from "@/components/chat/ReactionPicker";
import { ReplyPreview } from "@/components/chat/ReplyPreview";
import { MessageMediaViewer } from "@/components/media/MessageMediaViewer";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import type { MessageWithRelations } from "@/types/chat";

interface MessageBubbleProps {
  message: MessageWithRelations;
  currentUserId: string;
  isGroup: boolean;
  showSenderHeader: boolean;
  isHighlighted?: boolean;
  signedMediaUrl?: string;
  mediaLoading?: boolean;
  onRefreshMediaUrl?: (path: string) => Promise<string | null>;
  onReply: (message: MessageWithRelations) => void;
  onToggleReaction: (messageId: string, emoji: string) => void;
  onSoftDelete: (messageId: string) => void;
  onDismissFailed?: (tempId: string) => void;
  onJumpToMessage?: (messageId: string) => void;
}

function formatMessageTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function MessageBubble({
  message,
  currentUserId,
  isGroup,
  showSenderHeader,
  isHighlighted = false,
  signedMediaUrl,
  mediaLoading = false,
  onRefreshMediaUrl,
  onReply,
  onToggleReaction,
  onSoftDelete,
  onDismissFailed,
  onJumpToMessage,
}: MessageBubbleProps) {
  const isOwn = message.sender_id === currentUserId;
  const isDeleted = Boolean(message.deleted_at);
  const isOptimistic = message.id.startsWith("temp-");
  const isFailed = message.optimisticStatus === "failed";

  const senderHandle = message.sender?.username
    ? `@${message.sender.username}`
    : "Unknown";
  const senderDisplay =
    message.sender?.display_name?.trim() || senderHandle;
  const senderInitials = (
    message.sender?.display_name ||
    message.sender?.username ||
    "?"
  )
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      id={`msg-${message.id}`}
      className={cn(
        "group flex w-full gap-2 px-3 sm:px-4",
        isOwn ? "justify-end" : "justify-start",
        showSenderHeader ? "mt-3" : "mt-0.5",
        isHighlighted && "rounded-xl bg-[var(--chat-accent-soft)] py-1 transition-colors duration-500"
      )}
    >
      {/* Left avatar spacer for incoming group messages */}
      {!isOwn && isGroup && (
        <div className="w-7 shrink-0 pt-0.5">
          {showSenderHeader ? (
            <Avatar className="size-7">
              <AvatarImage
                src={message.sender?.avatar_url ?? undefined}
                alt={senderHandle}
              />
              <AvatarFallback className="text-[10px]">
                {senderInitials}
              </AvatarFallback>
            </Avatar>
          ) : null}
        </div>
      )}

      <div
        className={cn(
          "flex min-w-0 max-w-[82%] flex-col sm:max-w-[70%]",
          isOwn ? "items-end" : "items-start"
        )}
      >
        {/* Sender label for incoming group messages */}
        {!isOwn && isGroup && showSenderHeader && (
          <div className="mb-1 flex items-center gap-1.5 px-1 text-xs">
            <span className="font-medium text-foreground">{senderDisplay}</span>
            {message.sender?.username &&
              message.sender?.display_name && (
                <span className="text-muted-foreground">{senderHandle}</span>
              )}
          </div>
        )}

        <div
          className={cn(
            "flex items-end gap-1.5",
            isOwn ? "flex-row-reverse" : "flex-row"
          )}
        >
          {/* Bubble */}
          <div
            className={cn(
              "relative min-w-0 max-w-full rounded-2xl px-3.5 py-2 text-sm shadow-xs",
              isOwn
                ? "rounded-br-sm bg-[var(--chat-bubble-own)] text-[var(--chat-bubble-own-text)]"
                : "rounded-bl-sm border border-border bg-muted/75 text-foreground dark:bg-muted/60",
              isOptimistic && !isFailed && "opacity-75",
              isFailed && "border border-destructive bg-destructive/15 text-foreground"
            )}
          >
            {message.reply_to && !isDeleted && (
              <ReplyPreview
                replyTo={message.reply_to}
                isOwnMessage={isOwn}
                onJumpToMessage={onJumpToMessage}
              />
            )}

            {isDeleted ? (
              <p className="text-xs italic opacity-75">
                This message was deleted
              </p>
            ) : (
              <>
                {(message.message_type === "image" ||
                  message.message_type === "video") &&
                  message.media_path && (
                    <div className="mb-1">
                      <MessageMediaViewer
                        messageType={message.message_type}
                        mediaPath={message.media_path}
                        signedUrl={signedMediaUrl}
                        loading={mediaLoading}
                        onRefreshUrl={onRefreshMediaUrl}
                      />
                    </div>
                  )}
                {message.content && (
                  <p className="whitespace-pre-wrap [overflow-wrap:anywhere] leading-relaxed">
                    {message.content}
                  </p>
                )}
              </>
            )}

            <div
              className={cn(
                "mt-1 flex items-center gap-1.5 text-[10px] leading-none",
                isOwn && !isFailed
                  ? "justify-end text-primary-foreground/75"
                  : "justify-end text-muted-foreground"
              )}
            >
              {message.optimisticStatus === "sending" && (
                <span>Sending...</span>
              )}
              {isFailed && (
                <span className="font-medium text-destructive">Failed</span>
              )}
              {!message.optimisticStatus && (
                <span>{formatMessageTime(message.created_at)}</span>
              )}
            </div>
          </div>

          {/* Hover / focus action toolbar */}
          {!isDeleted && !isOptimistic && (
            <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => onReply(message)}
                aria-label="Reply to message"
                title="Reply"
                className="text-muted-foreground hover:text-foreground"
              >
                <Reply className="size-3.5" />
              </Button>
              <ReactionPicker
                onSelectEmoji={(emoji) => onToggleReaction(message.id, emoji)}
              />
              {isOwn && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => onSoftDelete(message.id)}
                  aria-label="Delete message"
                  title="Delete message"
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              )}
            </div>
          )}

          {isFailed && onDismissFailed && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => onDismissFailed(message.id)}
              aria-label="Dismiss failed message"
              title="Dismiss"
              className="text-destructive"
            >
              <X className="size-3.5" />
            </Button>
          )}
        </div>

        {/* Reactions */}
        {!isDeleted && !isOptimistic && (
          <ReactionBar
            reactions={message.reactions}
            currentUserId={currentUserId}
            onToggleReaction={(emoji) => onToggleReaction(message.id, emoji)}
            alignRight={isOwn}
          />
        )}
      </div>
    </div>
  );
}
