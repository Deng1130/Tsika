"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Loader2, RotateCcw, SendHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useMediaUpload } from "@/hooks/useMediaUpload";
import { formatFileSize, type MediaKind } from "@/lib/validations/media.schema";
import type { MessageWithRelations } from "@/types/chat";

interface MediaPreviewModalProps {
  open: boolean;
  file: File | null;
  mediaKind: MediaKind | null;
  conversationId: string;
  currentUserId: string;
  replyingTo: MessageWithRelations | null;
  onClose: () => void;
  onSent: (message: MessageWithRelations) => void;
}

export function MediaPreviewModal({
  open,
  file,
  mediaKind,
  conversationId,
  currentUserId,
  replyingTo,
  onClose,
  onSent,
}: MediaPreviewModalProps) {
  const [caption, setCaption] = useState("");
  const { uploading, progress, error, uploadAndSend, cancel, reset } =
    useMediaUpload();

  const previewUrl = useMemo(() => {
    if (!open || !file) return null;
    return URL.createObjectURL(file);
  }, [open, file]);

  // Always revoke temporary ObjectURL when preview closes or file changes
  useEffect(() => {
    if (!previewUrl) return;
    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleClose = async () => {
    await cancel();
    setCaption("");
    onClose();
  };

  const handleSend = async () => {
    if (!file || uploading) return;
    const created = await uploadAndSend({
      conversationId,
      userId: currentUserId,
      file,
      caption: caption.trim() || null,
      replyToMessageId: replyingTo?.id ?? null,
    });

    if (created) {
      setCaption("");
      reset();
      onSent(created);
      onClose();
    }
  };

  const replyAuthor = replyingTo?.sender?.username
    ? `@${replyingTo.sender.username}`
    : replyingTo?.sender?.display_name ?? "message";

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          void handleClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {mediaKind === "video" ? "Send Video" : "Send Photo"}
          </DialogTitle>
          {file && (
            <DialogDescription className="truncate">
              {file.name} ({formatFileSize(file.size)})
            </DialogDescription>
          )}
        </DialogHeader>

        {previewUrl && (
          <div className="overflow-hidden rounded-xl border border-border bg-muted/30">
            {mediaKind === "video" ? (
              <video
                src={previewUrl}
                controls
                preload="metadata"
                playsInline
                className="max-h-[340px] w-full bg-black"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Selected photo preview"
                className="max-h-[340px] w-full object-contain"
              />
            )}
          </div>
        )}

        {replyingTo && (
          <div className="rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
            Replying to <span className="font-medium text-foreground">{replyAuthor}</span>
          </div>
        )}

        <div className="space-y-3">
          <Input
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Add a caption (optional)..."
            maxLength={5000}
            disabled={uploading}
            aria-label="Media caption"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !uploading) {
                e.preventDefault();
                void handleSend();
              }
            }}
          />

          {uploading && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="size-3.5 animate-spin text-primary" />
                  Uploading...
                </span>
                <span className="font-medium tabular-nums text-foreground">
                  {progress}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <p className="flex-1">{error}</p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleClose()}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!file || uploading}
            onClick={() => void handleSend()}
          >
            {uploading ? (
              <>
                <Loader2 className="mr-1.5 size-4 animate-spin" />
                Sending...
              </>
            ) : error ? (
              <>
                <RotateCcw className="mr-1.5 size-4" />
                Retry
              </>
            ) : (
              <>
                <SendHorizontal className="mr-1.5 size-4" />
                Send
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
