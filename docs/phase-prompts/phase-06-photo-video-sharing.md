# Phase 06 — Photo and Video Sharing

**Dependencies**: Requires **Phase 05** to be complete. Must pass before starting **Phase 07**.

## Copy-Pasteable Prompt

```markdown
# Execute Tsika Phase 06: Photo and Video Sharing (15 MB Private Storage)

## 1. Phase Title & Objective
**Phase 06 — Photo and Video Sharing**
Objective: Implement private photo and video sharing up to **15 MB (15,728,640 bytes) per file** using Supabase Storage (`conversation-media` private bucket), client + Storage + database enforcement, pre-send preview modal, live upload progress, failure recovery, and authorized inline image/video playback via signed URLs.

**Dependencies**: Phase 05 must be complete. Phase 07 depends on this phase.

## 2. Context from the Overall Project
Tsika already supports real-time text messages, replies, and reactions. Now users must be able to attach photos and videos (`<= 15 MB`) inside both 1:1 and group conversations, see previews and upload progress, view/play media inline, and stay protected so unauthorized users can never access private conversation files.

## 3. Relevant Blueprint Documents to Consult
1. `GEMINI.md` and `.agents/skills/messaging-project-guide/SKILL.md`
2. `docs/system-blueprint/README.md` & `docs/changes/CURRENT_STATUS.md`
3. `docs/system-blueprint/04-security-and-rls.md` (Section 4: Storage Bucket RLS)
4. `docs/system-blueprint/07-storage-and-media.md`
5. `docs/system-blueprint/09-routes-and-components.md`

## 4. Specific Tasks to Accomplish
1. Create SQL migration `supabase/migrations/<timestamp>_conversation_media_storage.sql`:
   - Insert/configure private bucket `conversation-media` (`public = false`, `file_size_limit = 15728640`, `allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime']`).
   - Add `storage.objects` RLS policies (`SELECT`, `INSERT`, `DELETE`) validating `bucket_id = 'conversation-media'`, `(storage.foldername(name))[1]::uuid` membership via `is_conversation_member`, and `(storage.foldername(name))[2] = auth.uid()::text` on uploads/deletes.
2. Create `src/lib/validations/media.schema.ts` enforcing `15 * 1024 * 1024` (`15728640`) bytes and allowed image/video MIME types with beginner-friendly error messages.
3. Create `src/services/media.service.ts`:
   - `uploadConversationMedia({ conversationId, userId, file, onProgress, signal })`: uploads **directly from browser to Supabase Storage** via `XMLHttpRequest` (`xhr.upload.onprogress`) using the active user's JWT so upload progress (`0–100%`) and cancellation work without hitting Vercel's 4.5 MB API payload limit.
   - `getSignedMediaUrls(paths)`: batch-requests 1-hour signed URLs (`createSignedUrls`).
4. Create hooks `src/hooks/useMediaUpload.ts` and `src/hooks/useSignedMediaUrls.ts` (including automatic one-time signed URL refresh on expiry error).
5. Build modular media UI components and wire them into `MessageComposer` & `MessageBubble`:
   - `MediaPickerButton.tsx` (file validation before opening preview).
   - `MediaPreviewModal.tsx` (pre-send image/video preview, optional caption, progress bar `0–100%`, Cancel, and Retry on upload failure).
   - `MessageMediaViewer.tsx` (inline image thumbnail + click-to-zoom lightbox dialog; inline `<video controls preload="metadata" playsInline>` player; clean loading skeleton and broken-link recovery).
   - Update `ReplyPreview.tsx` so replying to a photo/video with no caption shows `"Photo"` or `"Video"`.

## 5. Technical Implementation Instructions
- **NEVER proxy media files through Next.js API routes or Server Actions** (Vercel caps request payloads at 4.5 MB, which would break 15 MB uploads).
- Always revoke temporary `URL.createObjectURL` strings on modal close/unmount.
- If Storage upload succeeds but DB `messages` insert fails, either retry DB insert or delete the orphaned storage object and surface a clear retry option.

## 6. Database Modifications
- New SQL migration in `supabase/migrations/` creating the `conversation-media` bucket (`file_size_limit = 15728640`, MIME whitelist, `public = false`) and `storage.objects` RLS policies.

## 7. Security Considerations
- Bucket `conversation-media` MUST have `public = false`.
- File size (`<= 15728640`) and MIME types MUST be enforced in BOTH `media.schema.ts` AND Supabase Storage bucket configuration + PostgreSQL `messages.media_size_bytes` check constraint.
- Non-members of a conversation MUST receive `403` / unauthorized error if attempting to upload into `{other_conversation_id}/...` or generate a signed URL for another conversation's `media_path`.

## 8. Files & Components Expected to Be Created or Modified
- `supabase/migrations/<timestamp>_conversation_media_storage.sql`
- `src/lib/validations/media.schema.ts`
- `src/services/media.service.ts`
- `src/hooks/useMediaUpload.ts`, `src/hooks/useSignedMediaUrls.ts`
- `src/components/media/MediaPickerButton.tsx`, `MediaPreviewModal.tsx`, `MessageMediaViewer.tsx`
- `src/components/chat/MessageComposer.tsx`, `MessageBubble.tsx`, `ReplyPreview.tsx`

## 9. Testing & Verification Requirements
- Run `npm run typecheck`, `npm run lint`, `npm run build`.
- Verify:
  1. Valid photo (`<= 15 MB`) and valid video (`<= 15 MB`, e.g., MP4/WebM) show preview before send, display live upload progress, arrive in real time for the other user, and render/play cleanly.
  2. File > 15 MB (e.g., 16 MB) and unsupported file types (e.g., `.exe`, `.pdf`) are blocked immediately in UI AND rejected by Storage bucket limits if sent directly.
  3. Simulated network failure during upload shows an error with Retry/Cancel without crashing the app.
  4. Non-member user attempting to request a signed URL or upload to another conversation's folder is blocked by Storage RLS.

## 10. Acceptance Criteria
- [ ] `conversation-media` private bucket and Storage RLS policies pushed cleanly.
- [ ] 15 MB photo and video uploads work end-to-end with progress bar, inline playback, and replies.
- [ ] Both frontend and backend/storage reject oversized (> 15 MB) and disallowed MIME files.
- [ ] Unauthorized users cannot view or upload private conversation media.

## 11. Documentation Updates Required
- Update `docs/changes/CHANGELOG.md` and `docs/changes/CURRENT_STATUS.md`.
- Update `07-storage-and-media.md` or `KNOWN_ISSUES.md` if any MIME codec / mobile browser quirk is discovered.

## 12. What Must NOT Be Changed or Built
- Do NOT implement conversation accent themes yet (Phase 07).
- Do NOT make `conversation-media` public or serve private files via unauthenticated URLs.

## 13. Completion Report Format
Report:
1. Summary of photo/video upload & playback architecture built.
2. Migration and files created/modified.
3. Static checks and media/size/authorization test results.
4. Any manual steps (`npx supabase db push`).
5. Documentation updates and Phase 07 readiness.
```
