import { z } from "zod";

export const MAX_MEDIA_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MiB (15,728,640 bytes)

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const ALLOWED_VIDEO_MIME_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

export const ALLOWED_MEDIA_MIME_TYPES = [
  ...ALLOWED_IMAGE_MIME_TYPES,
  ...ALLOWED_VIDEO_MIME_TYPES,
] as const;

export type AllowedMediaMimeType = (typeof ALLOWED_MEDIA_MIME_TYPES)[number];
export type MediaKind = "image" | "video";

export const MEDIA_ACCEPT_ATTRIBUTE = ALLOWED_MEDIA_MIME_TYPES.join(",");

const MIME_TO_EXTENSION: Record<AllowedMediaMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

export const mediaFileSchema = z.object({
  name: z.string().min(1, "File name is required."),
  size: z
    .number()
    .positive("The selected file is empty. Please choose a valid photo or video.")
    .max(
      MAX_MEDIA_FILE_SIZE_BYTES,
      "File is too large. Maximum allowed size is 15 MB per photo or video."
    ),
  type: z.enum(ALLOWED_MEDIA_MIME_TYPES, {
    message:
      "Unsupported file format. Please choose a JPEG, PNG, WebP, GIF, MP4, WebM, or MOV file.",
  }),
});

export function getMediaKindFromMime(mimeType: string): MediaKind | null {
  if ((ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mimeType)) {
    return "image";
  }
  if ((ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(mimeType)) {
    return "video";
  }
  return null;
}

export function getExtensionFromMime(mimeType: string): string {
  if (mimeType in MIME_TO_EXTENSION) {
    return MIME_TO_EXTENSION[mimeType as AllowedMediaMimeType];
  }
  return "bin";
}

export function validateMediaFile(
  file: Pick<File, "name" | "size" | "type">
):
  | { ok: true; kind: MediaKind; mimeType: AllowedMediaMimeType }
  | { ok: false; error: string } {
  const parsed = mediaFileSchema.safeParse({
    name: file.name,
    size: file.size,
    type: file.type,
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error:
        firstIssue?.message ??
        "Invalid file. Please choose a photo or video under 15 MB.",
    };
  }

  const kind = getMediaKindFromMime(parsed.data.type);
  if (!kind) {
    return {
      ok: false,
      error: "Unsupported file format.",
    };
  }

  return {
    ok: true,
    kind,
    mimeType: parsed.data.type,
  };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
