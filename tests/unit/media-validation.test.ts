import { describe, expect, it } from "vitest";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  ALLOWED_VIDEO_MIME_TYPES,
  formatFileSize,
  getExtensionFromMime,
  getMediaKindFromMime,
  MAX_MEDIA_FILE_SIZE_BYTES,
  validateMediaFile,
} from "@/lib/validations/media.schema";

describe("15 MB media boundary and MIME validation", () => {
  it("defines MAX_MEDIA_FILE_SIZE_BYTES as exactly 15 MiB (15,728,640 bytes)", () => {
    expect(MAX_MEDIA_FILE_SIZE_BYTES).toBe(15_728_640);
  });

  it("accepts files up to 15,728,640 bytes and rejects 15,728,641 bytes or 0 bytes", () => {
    expect(
      validateMediaFile({
        name: "exact-limit.mp4",
        size: 15_728_640,
        type: "video/mp4",
      })
    ).toEqual({
      ok: true,
      kind: "video",
      mimeType: "video/mp4",
    });

    const overLimit = validateMediaFile({
      name: "too-big.mp4",
      size: 15_728_641,
      type: "video/mp4",
    });
    expect(overLimit.ok).toBe(false);
    if (!overLimit.ok) {
      expect(overLimit.error).toContain("15 MB");
    }

    const emptyFile = validateMediaFile({
      name: "empty.png",
      size: 0,
      type: "image/png",
    });
    expect(emptyFile.ok).toBe(false);
  });

  it("allows all supported image and video MIME types and rejects unsafe formats", () => {
    for (const mime of ALLOWED_IMAGE_MIME_TYPES) {
      const res = validateMediaFile({ name: "photo", size: 1024, type: mime });
      expect(res).toEqual({ ok: true, kind: "image", mimeType: mime });
    }

    for (const mime of ALLOWED_VIDEO_MIME_TYPES) {
      const res = validateMediaFile({ name: "clip", size: 1024, type: mime });
      expect(res).toEqual({ ok: true, kind: "video", mimeType: mime });
    }

    for (const badMime of [
      "image/svg+xml",
      "application/pdf",
      "text/html",
      "video/x-msvideo",
    ]) {
      const res = validateMediaFile({
        name: "file",
        size: 1024,
        type: badMime,
      });
      expect(res.ok).toBe(false);
    }
  });

  it("maps MIME types to media kind, extensions, and readable sizes", () => {
    expect(getMediaKindFromMime("image/jpeg")).toBe("image");
    expect(getMediaKindFromMime("video/quicktime")).toBe("video");
    expect(getMediaKindFromMime("application/octet-stream")).toBeNull();

    expect(getExtensionFromMime("image/jpeg")).toBe("jpg");
    expect(getExtensionFromMime("video/quicktime")).toBe("mov");
    expect(getExtensionFromMime("unknown/type")).toBe("bin");

    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(2048)).toBe("2.0 KB");
    expect(formatFileSize(15 * 1024 * 1024)).toBe("15.0 MB");
  });
});
