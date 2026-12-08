"use client";

import { useCallback, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  deleteConversationMedia,
  uploadConversationMedia,
  type UploadedConversationMedia,
} from "@/services/media.service";
import { sendMediaMessage } from "@/services/message.service";
import type { MessageWithRelations } from "@/types/chat";

interface UploadAndSendParams {
  conversationId: string;
  userId: string;
  file: File;
  caption?: string | null;
  replyToMessageId?: string | null;
}

export function useMediaUpload() {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  // If Storage upload succeeds but DB insert fails, keep the uploaded metadata
  // so Retry only retries the DB insert and Cancel cleans up the orphaned file.
  const pendingStorageObjectRef = useRef<UploadedConversationMedia | null>(
    null
  );

  const cleanupOrphanedObject = useCallback(async () => {
    const pending = pendingStorageObjectRef.current;
    if (!pending) return;
    pendingStorageObjectRef.current = null;
    try {
      const supabase = createClient();
      await deleteConversationMedia(supabase, pending.path);
    } catch {
      // Best-effort cleanup of orphaned storage file
    }
  }, []);

  const uploadAndSend = useCallback(
    async ({
      conversationId,
      userId,
      file,
      caption,
      replyToMessageId,
    }: UploadAndSendParams): Promise<MessageWithRelations | null> => {
      const supabase = createClient();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setUploading(true);
      setError(null);

      try {
        let uploaded = pendingStorageObjectRef.current;

        if (!uploaded) {
          setProgress(0);
          uploaded = await uploadConversationMedia({
            supabase,
            conversationId,
            userId,
            file,
            onProgress: setProgress,
            signal: controller.signal,
          });
          pendingStorageObjectRef.current = uploaded;
        } else {
          setProgress(100);
        }

        const created = await sendMediaMessage(supabase, {
          conversationId,
          content: caption ?? null,
          replyToMessageId: replyToMessageId ?? null,
          messageType: uploaded.kind,
          mediaPath: uploaded.path,
          mediaMimeType: uploaded.mimeType,
          mediaSizeBytes: uploaded.sizeBytes,
        });

        pendingStorageObjectRef.current = null;
        return created;
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return null;
        }
        const message =
          err instanceof Error
            ? err.message
            : "Failed to upload media. Please try again.";
        setError(message);
        return null;
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setUploading(false);
      }
    },
    []
  );

  const cancel = useCallback(async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    await cleanupOrphanedObject();
    setUploading(false);
    setProgress(0);
    setError(null);
  }, [cleanupOrphanedObject]);

  const reset = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    void cleanupOrphanedObject();
    setUploading(false);
    setProgress(0);
    setError(null);
  }, [cleanupOrphanedObject]);

  return {
    uploading,
    progress,
    error,
    uploadAndSend,
    cancel,
    reset,
  };
}
