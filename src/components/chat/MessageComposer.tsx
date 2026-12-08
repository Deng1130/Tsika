"use client";

import { useEffect, useRef, useState } from "react";
import { CornerUpLeft, SendHorizontal, X } from "lucide-react";
import { MediaPickerButton } from "@/components/media/MediaPickerButton";
import { MediaPreviewModal } from "@/components/media/MediaPreviewModal";
import { Button } from "@/components/ui/button";
import type { MediaKind } from "@/lib/validations/media.schema";
import type { MessageWithRelations } from "@/types/chat";

interface MessageComposerProps {
  conversationId: string;
  currentUserId: string;
  replyingTo: MessageWithRelations | null;
  onCancelReply: () => void;
  onSend: (content: string, replyTo: MessageWithRelations | null) => Promise<void>;
  onMediaSent: (message: MessageWithRelations) => void;
}

export function MessageComposer({
  conversationId,
  currentUserId,
  replyingTo,
  onCancelReply,
  onSend,
  onMediaSent,
}: MessageComposerProps) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<{
    file: File;
    kind: MediaKind;
  } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (replyingTo) {
      textareaRef.current?.focus();
    }
  }, [replyingTo]);

  const adjustHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  };

  const handleSubmit = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const activeReply = replyingTo;
    setText("");
    onCancelReply();
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    setSending(true);
    try {
      await onSend(trimmed, activeReply);
    } catch {
      // Restore draft if send failed so the user doesn't lose text
      setText(trimmed);
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    } else if (e.key === "Escape" && replyingTo) {
      onCancelReply();
    }
  };

  const replyAuthor = replyingTo?.sender?.username
    ? `@${replyingTo.sender.username}`
    : replyingTo?.sender?.display_name ?? "message";

  return (
    <div className="border-t border-border bg-card px-3 py-2.5 sm:px-4">
      {replyingTo && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/50 px-3 py-1.5 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            <CornerUpLeft className="size-3.5 shrink-0 text-[var(--chat-accent)]" />
            <div className="min-w-0">
              <span className="font-semibold text-foreground">
                Replying to {replyAuthor}
              </span>
              <p className="truncate text-muted-foreground">
                {replyingTo.deleted_at
                  ? "Original message deleted"
                  : replyingTo.content ||
                    (replyingTo.message_type === "image"
                      ? "Photo"
                      : replyingTo.message_type === "video"
                        ? "Video"
                        : "Attachment")}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onCancelReply}
            aria-label="Cancel reply"
            title="Cancel reply"
          >
            <X className="size-3.5" />
          </Button>
        </div>
      )}

      <div className="flex items-end gap-2">
        <MediaPickerButton
          disabled={sending}
          onFileSelected={(file, kind) => setSelectedMedia({ file, kind })}
        />

        <textarea
          ref={textareaRef}
          rows={1}
          maxLength={5000}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            adjustHeight();
          }}
          onKeyDown={handleKeyDown}
          placeholder="Write a message..."
          aria-label="Message input"
          className="max-h-[140px] min-h-[40px] flex-1 resize-none rounded-xl border border-input bg-background px-3.5 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--chat-ring)]"
        />

        <Button
          type="button"
          size="icon"
          onClick={() => void handleSubmit()}
          disabled={!text.trim() || sending}
          aria-label="Send message"
          title="Send message"
          className="size-10 shrink-0 rounded-xl bg-[var(--chat-accent)] text-[var(--chat-accent-foreground)] hover:opacity-90 disabled:opacity-50"
        >
          <SendHorizontal className="size-4" />
        </Button>
      </div>

      <MediaPreviewModal
        open={Boolean(selectedMedia)}
        file={selectedMedia?.file ?? null}
        mediaKind={selectedMedia?.kind ?? null}
        conversationId={conversationId}
        currentUserId={currentUserId}
        replyingTo={replyingTo}
        onClose={() => setSelectedMedia(null)}
        onSent={(message) => {
          onCancelReply();
          onMediaSent(message);
        }}
      />
    </div>
  );
}
