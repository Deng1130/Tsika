# 07 — Supabase Storage & Media Architecture (Photos & Videos)

## 1. Requirements & Limits Summary

| Rule | Value | Where Enforced |
| :--- | :--- | :--- |
| **Max File Size (Chat Media)** | **15 MB** (`15,728,640` bytes = 15 MiB) | Client Zod/file check + Storage Bucket `file_size_limit` + PostgreSQL `CHECK (media_size_bytes <= 15728640)` |
| **Max File Size (Avatars)** | **5 MB** (`5,242,880` bytes) | Client check + `avatars` Bucket `file_size_limit` |
| **Allowed Image MIME Types** | `image/jpeg`, `image/png`, `image/webp`, `image/gif` | Client check + Storage Bucket `allowed_mime_types` |
| **Allowed Video MIME Types** | `video/mp4`, `video/webm`, `video/quicktime` (`.mov`) | Client check + Storage Bucket `allowed_mime_types` |
| **Bucket Visibility (`conversation-media`)** | **Private (`public = false`)** | Supabase Storage bucket config + `storage.objects` RLS |
| **Bucket Visibility (`avatars`)** | Public read or signed read (`public = true`, upload restricted to owner) | Supabase Storage bucket config + `storage.objects` RLS |

---

## 2. File Size Limit vs. Platform Limits (Important Architectural Distinction)

Beginners often accidentally route file uploads through a Next.js API route (`/api/upload`), which fails in production on Vercel:

| Limit | Value | Why It Matters for Tsika |
| :--- | :--- | :--- |
| **Tsika Per-File Limit** | **15 MB** (`15,728,640` bytes) | Product rule per file; validated on client, Storage bucket, and DB column constraint. |
| **Vercel Serverless Payload Limit** | **4.5 MB** | Requests hitting Next.js Route Handlers/Server Actions on Vercel fail with `413 Content Too Large` above 4.5 MB. **Therefore, Tsika NEVER proxies media files through Next.js.** |
| **Supabase Storage Global Upload Limit** | **50 MB** (Free Tier default) / up to 50 GB (Pro, resumable) | Browser uploads **directly** to Supabase Storage using the user's authenticated JWT. 15 MB fits cleanly inside Supabase's 50 MB Free Tier standard upload limit. |

---

## 3. Storage Bucket & Object Path Conventions

All migrations define the buckets and RLS policies declaratively in SQL (`storage.buckets` + `storage.objects` policies):

### A. `conversation-media` (Private)
- **Path Pattern**: `{conversation_id}/{sender_id}/{message_uuid}.{ext}`
  - Segment 1 (`[1]`): `conversation_id` (checked by RLS with `is_conversation_member`)
  - Segment 2 (`[2]`): `sender_id` (checked by RLS `= auth.uid()::text`)
  - Segment 3 (`[3]`): `{uuid}.{ext}` (prevents filename collisions and path traversal)

### B. `avatars`
- **User Avatar Path**: `{user_id}/avatar-{timestamp}.{ext}`
- **Group Avatar Path**: `group-{conversation_id}/avatar-{timestamp}.{ext}` (writeable only if `is_conversation_admin(conversation_id, auth.uid())`)

---

## 4. End-to-End Media Upload & Playback Flow

```mermaid
sequenceDiagram
    actor User
    participant UI as Composer / MediaPicker
    participant XHR as Direct Upload (Supabase Storage REST)
    participant Store as Storage (conversation-media)
    participant DB as PostgreSQL (messages)

    User->>UI: Picks photo or video
    UI->>UI: Validate MIME type & size <= 15 MB
    alt Invalid type or > 15 MB
        UI-->>User: Inline error ("Max file size is 15 MB" / unsupported format)
    else Valid file
        UI-->>User: Render local ObjectURL preview + optional caption input
        User->>UI: Clicks Send
        UI->>XHR: Upload to conversation-media/{convId}/{userId}/{uuid}.{ext} with progress callback
        XHR->>Store: Authenticated PUT/POST (RLS verifies membership & folder path)
        alt Upload fails (network / 413 / 403)
            XHR-->>UI: Show error banner + "Retry" / "Cancel" button
        else Upload succeeds
            Store-->>XHR: 200 OK
            XHR->>DB: INSERT INTO messages (message_type, media_path, media_mime_type, media_size_bytes, content)
            DB-->>UI: Message committed & broadcast via Realtime
        end
    end
```

### Progress Tracking Implementation Note
Standard `supabase.storage.from(...).upload(...)` uses `fetch()`, which does not expose upload progress percentage in browsers. To show accurate upload progress (`0%` → `100%`) without adding third-party libraries:
- `src/services/media.service.ts` obtains the active session access token (`supabase.auth.getSession()`) and sends an `XMLHttpRequest` (`xhr.upload.onprogress`) directly to `${NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/conversation-media/${path}` with `Authorization: Bearer <access_token>` and `apikey: <anon_key>`, OR uses TUS resumable upload protocol supported natively by Supabase Storage.
- An `AbortController` / `xhr.abort()` lets the user cancel an in-flight upload cleanly.

---

## 5. Private Media Access (Signed URLs)

Because `conversation-media` has `public = false`, plain public URLs return `400/404` or `403`.

1. **Generating Signed URLs**:
   - When loading a page of messages containing `media_path`, the client (or server helper using the authenticated user's session—never the service role key) calls:
     `supabase.storage.from('conversation-media').createSignedUrls(paths, 3600)` (1-hour TTL).
   - Storage RLS verifies that `auth.uid()` belongs to `{conversation_id}` before signing.
2. **In-Memory Caching & Expiry Recovery**:
   - A lightweight hook/cache maps `media_path -> { signedUrl, expiresAt }`.
   - If an `<img>` or `<video>` encounters an expired token error (`onError` after long idle), the component requests a fresh signed URL for that single `media_path` once.
3. **Inline Rendering**:
   - **Images**: Responsive rounded thumbnail inside the bubble (`max-w-[280px] sm:max-w-[340px]`, `object-cover`, click to open full-screen lightbox modal).
   - **Videos**: Native `<video controls preload="metadata" playsInline>` with max responsive container size so mobile users can play/pause, scrub, and fullscreen reliably.
   - **Cleanup**: `URL.revokeObjectURL(...)` is always called when discarding pre-send previews to prevent memory leaks.
