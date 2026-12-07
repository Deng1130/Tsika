# ADR 0003 — Private Storage Bucket, Direct Uploads & Signed URLs

- **Status**: Accepted
- **Date**: 2026-12-07
- **Phase**: Phase 01

## Context
Users must send photos and videos up to 15 MB per file, while unauthorized users must be strictly blocked from accessing private conversation media.

## Decision
1. Store chat media in a **private** Supabase Storage bucket (`conversation-media`, `public = false`, `file_size_limit = 15728640`, restricted `allowed_mime_types`).
2. Upload files **directly from the browser to Supabase Storage** using the authenticated user's session token (via XHR for progress tracking), rather than proxying through Next.js API routes or Server Actions.
3. Read media via short-lived **Signed URLs** (`createSignedUrls`, 1-hour expiry) authorized by Storage RLS.

## Consequences
- Avoids Vercel's 4.5 MB Serverless Function payload ceiling, allowing 15 MB uploads to succeed reliably in production.
- Private files never get unauthenticated public URLs; non-members receive `403` from Storage RLS.
- Requires client-side signed URL caching and expiry refresh handling (documented in `07-storage-and-media.md` and `KNOWN_ISSUES.md`).
