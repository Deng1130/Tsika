"use client";

import { cn } from "cn";
import { Film, ImageIcon } from "lucide-react";
import type { MessageReplySnippet } from "@/types/chat";

interface ReplyPreviewProps {
  replyTo: MessageReplySnippet;
  isOwnMessage?: boolean;
  onJumpToMessage?: (messageId: string) => void;
}

export function ReplyPreview({
  replyTo,
  isOwnMessage = false,
  onJumpToMessage,
}: ReplyPreviewProps) {
  const senderLabel = replyTo.sender?.username
    ? `@${replyTo.sender.username}`
    : replyTo.sender?.display_name ?? "Unknown user";

  const isDeleted = Boolean(replyTo.deleted_at);

  const renderSnippet = () => {
    if (isDeleted) {
      return <span className="italic opacity-80">Original message deleted</span>;
    }
    if (replyTo.content && replyTo.content.trim().length > 0) {
      return <span className="line-clamp-2">{replyTo.content}</span>;
    }
    if (replyTo.message_type === "image") {
      return (
        <span className="inline-flex items-center gap-1">
          <ImageIcon className="size-3 shrink-0" />
          Photo
        </span>
      );
    }
    if (replyTo.message_type === "video") {
      return (
        <span className="inline-flex items-center gap-1">
          <Film className="size-3 shrink-0" />
          Video
        </span>
      );
    }
    return <span className="italic opacity-80">Message</span>;
  };

  return (
    <button
      type="button"
      onClick={() => onJumpToMessage?.(replyTo.id)}
      className={cn(
        "mb-1.5 flex w-full flex-col rounded-lg border-l-2 px-2.5 py-1.5 text-left text-xs transition-colors",
        isOwnMessage
          ? "border-primary-foreground/60 bg-primary-foreground/10 text-primary-foreground/90 hover:bg-primary-foreground/15"
          : "border-primary/60 bg-background/70 text-foreground/85 hover:bg-background"
      )}
    >
      <span className="truncate font-semibold">{senderLabel}</span>
      <div className="mt-0.5 text-[11px] leading-snug opacity-90">
        {renderSnippet()}
      </div>
    </button>
  );
}
