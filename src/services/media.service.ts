import type { SupabaseClient } from "@supabase/supabase-js";
import { getPublicEnv } from "@/lib/env";
import {
  getExtensionFromMime,
  validateMediaFile,
  type AllowedMediaMimeType,
  type MediaKind,
} from "@/lib/validations/media.schema";
import type { Database } from "@/types/database";

type TypedSupabaseClient = SupabaseClient<Database>;

export const CONVERSATION_MEDIA_BUCKET = "conversation-media";
export const SIGNED_URL_TTL_SECONDS = 3600; // 1 hour

export interface UploadConversationMediaParams {
  supabase: TypedSupabaseClient;
  conversationId: string;
  userId: string;
  file: File;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

export interface UploadedConversationMedia {
  path: string;
  kind: MediaKind;
  mimeType: AllowedMediaMimeType;
  sizeBytes: number;
}

export function buildConversationMediaPath(
  conversationId: string,
  userId: string,
  mimeType: string
): string {
  const ext = getExtensionFromMime(mimeType);
  return `${conversationId}/${userId}/${crypto.randomUUID()}.${ext}`;
}

function parseStorageErrorMessage(
  status: number,
  responseText: string
): string {
  if (status === 413) {
    return "File exceeds the 15 MB storage limit.";
  }
  if (status === 401 || status === 403) {
    return "You do not have permission to upload media to this conversation.";
  }
  if (status === 415) {
    return "Unsupported media format.";
  }

  try {
    const parsed = JSON.parse(responseText) as {
      message?: string;
      error?: string;
    };
    if (parsed.message) return parsed.message;
    if (parsed.error) return parsed.error;
  } catch {
    // Ignore non-JSON error responses
  }

  return `Upload failed (HTTP ${status}). Please try again.`;
}

/**
 * Uploads a photo or video directly from the browser to Supabase Storage
 * using XMLHttpRequest so upload progress (0-100%) and cancellation work
 * without hitting Vercel's 4.5 MB serverless payload limit.
 */
export async function uploadConversationMedia({
  supabase,
  conversationId,
  userId,
  file,
  onProgress,
  signal,
}: UploadConversationMediaParams): Promise<UploadedConversationMedia> {
  const validation = validateMediaFile(file);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  if (signal?.aborted) {
    throw new DOMException("Upload cancelled.", "AbortError");
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError || !session?.access_token) {
    throw new Error("You must be signed in to upload media.");
  }

  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } =
    getPublicEnv();
  const path = buildConversationMediaPath(
    conversationId,
    userId,
    validation.mimeType
  );
  const endpoint = `${NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/${CONVERSATION_MEDIA_BUCKET}/${path}`;

  return new Promise<UploadedConversationMedia>((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    const handleAbort = () => {
      xhr.abort();
    };

    const cleanup = () => {
      signal?.removeEventListener("abort", handleAbort);
    };

    signal?.addEventListener("abort", handleAbort, { once: true });

    xhr.open("POST", endpoint, true);
    xhr.setRequestHeader("Authorization", `Bearer ${session.access_token}`);
    xhr.setRequestHeader("apikey", NEXT_PUBLIC_SUPABASE_ANON_KEY);
    xhr.setRequestHeader("Content-Type", validation.mimeType);
    xhr.setRequestHeader("x-upsert", "false");

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || event.total <= 0) return;
      const percent = Math.min(
        100,
        Math.round((event.loaded / event.total) * 100)
      );
      onProgress?.(percent);
    };

    xhr.onload = () => {
      cleanup();
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve({
          path,
          kind: validation.kind,
          mimeType: validation.mimeType,
          sizeBytes: file.size,
        });
      } else {
        reject(new Error(parseStorageErrorMessage(xhr.status, xhr.responseText)));
      }
    };

    xhr.onerror = () => {
      cleanup();
      reject(
        new Error(
          "Network error while uploading media. Please check your connection and try again."
        )
      );
    };

    xhr.onabort = () => {
      cleanup();
      reject(new DOMException("Upload cancelled.", "AbortError"));
    };

    xhr.send(file);
  });
}

export async function deleteConversationMedia(
  supabase: TypedSupabaseClient,
  path: string
): Promise<void> {
  if (!path) return;
  const { error } = await supabase.storage
    .from(CONVERSATION_MEDIA_BUCKET)
    .remove([path]);
  if (error) {
    throw new Error(error.message);
  }
}

export async function getSignedMediaUrls(
  supabase: TypedSupabaseClient,
  paths: string[]
): Promise<Map<string, string>> {
  const uniquePaths = Array.from(new Set(paths.filter(Boolean)));
  const result = new Map<string, string>();
  if (uniquePaths.length === 0) return result;

  const { data, error } = await supabase.storage
    .from(CONVERSATION_MEDIA_BUCKET)
    .createSignedUrls(uniquePaths, SIGNED_URL_TTL_SECONDS);

  if (error) {
    throw new Error(error.message);
  }

  for (const item of data ?? []) {
    if (item.path && item.signedUrl && !item.error) {
      result.set(item.path, item.signedUrl);
    }
  }

  return result;
}

export async function getSignedMediaUrl(
  supabase: TypedSupabaseClient,
  path: string
): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await supabase.storage
    .from(CONVERSATION_MEDIA_BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);

  if (error || !data?.signedUrl) {
    return null;
  }

  return data.signedUrl;
}
