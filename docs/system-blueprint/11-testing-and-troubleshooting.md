# 11 — Testing Strategy, Quality Gates & Troubleshooting

## 1. Comprehensive Testing Matrix (All 15 Required Areas)

Every phase must pass its own verification gate before the next phase starts. Phase 08 consolidates the full suite:

| # | Area (Master Prompt §11) | Automated Coverage | Manual / E2E Verification |
| :-: | :--- | :--- | :--- |
| 1 | **Authentication** | Zod schema unit tests (`vitest`) + Auth redirect middleware tests | Sign up, log out, refresh persistence, protected `/chat` redirect, forgot/reset password, Google OAuth flow |
| 2 | **Username Uniqueness** | Validation regex tests + DB `lower(username)` constraint test | Attempt `@Alex` when `@alex` exists -> rejected cleanly on signup, onboarding, and profile edit |
| 3 | **User Search** | Search query sanitization tests | Search by username prefix finds match; searching by email or display name returns **0 results**; no email in network response |
| 4 | **Private Conversations** | RPC idempotency test | Two users clicking "Message" simultaneously or repeatedly reuse the exact same `conversation_id` |
| 5 | **Group Conversations** | Role/permission validation tests | Create group with name/avatar, add members, promote/demote admin (owner only), verify sender names on messages |
| 6 | **Messaging Send & Receive** | Keyset pagination & dedup unit tests | Real-time message arrives in second browser < 1s without refresh; "Load older" fetches previous 30 messages smoothly |
| 7 | **Message Replies** | Cross-conversation reply trigger test (DB rejects spoofed ID) | Reply to message -> quote renders original text/media -> soft-deleting parent shows safe fallback |
| 8 | **Emoji Reactions** | Reaction aggregation/toggle unit tests + `UNIQUE` constraint | Add reaction, reload page (persists), toggle off, verify duplicate same-emoji insert by same user fails |
| 9 | **File Upload (Photo & Video)** | `media.schema.ts` MIME & size unit tests | Preview modal before send, progress `0–100%`, image lightbox & `<video controls>` playback, retry on simulated offline error |
| 10 | **15 MB File Size Limit** | Boundary tests (`15728640` bytes passes; `15728641` fails) | Uploading 16 MB video blocked in UI AND rejected if attempted directly against Storage/DB |
| 11 | **Storage Authorization** | SQL / API unauthorized signed-URL test | User C (non-member) attempting to sign or fetch User A/B's `conversation-media` object receives `403/400` error |
| 12 | **RLS Security Audit** | Automated SQL/API cross-user penetration script | Non-member cannot `SELECT` conversations/messages/reactions, cannot spoof `sender_id` or `user_id`, cannot promote own `role` |
| 13 | **Theme Persistence** | `themes.ts` mapping tests | Switch chat to Purple -> refresh & re-login -> stays Purple; Group chat stays independent for User A vs User B |
| 14 | **Light / Dark Mode** | Contrast token audit + DOM class test | Toggle Dark/Light -> refresh -> persists; check all 6 accent themes in both modes for readable text |
| 15 | **Responsive Layout** | Playwright viewport tests (`1280x800` desktop, `390x844` mobile) | Desktop shows 2-pane sidebar + thread; Mobile shows list at `/chat` and full-screen thread with Back button at `/chat/[id]` |

---

## 2. Phase Gate Rule

> [!CAUTION]
> **Do not proceed to the next development phase if any acceptance criterion or security test in the current phase fails.** Fix regressions immediately and document fixes in `docs/changes/CHANGELOG.md`.

---

## 3. Beginner Troubleshooting Runbooks

### Issue 1: Google Login redirects back to `localhost:3000` or shows `redirect_uri_mismatch`
- **Cause**: Google Cloud Console's **Authorized redirect URIs** must contain **Supabase's** callback (`https://<project-ref>.supabase.co/auth/v1/callback`), NOT your Next.js URL; meanwhile Supabase's **Redirect URLs** must contain your Next.js `/auth/callback` URL.
- **Fix**: Check Section 4 of `10-setup-and-deployment.md`.

### Issue 2: PostgreSQL error `42P17: infinite recursion detected in policy for relation "conversation_members"`
- **Cause**: An RLS policy on `conversation_members` directly ran `SELECT ... FROM conversation_members` without going through a `SECURITY DEFINER` function.
- **Fix**: Ensure all membership/admin policies call `public.is_conversation_member(...)`, `is_conversation_admin(...)`, or `is_conversation_owner(...)`.

### Issue 3: Messages save to database, but the other browser doesn't receive them live
- **Checklist**:
  1. Confirm `public.messages` and `public.message_reactions` are added to `supabase_realtime` publication in migrations.
  2. Confirm the receiving user is actually a member of `conversation_id` (Realtime checks `SELECT` RLS policies before broadcasting!).
  3. Confirm reaction `DELETE` events have `ALTER TABLE public.message_reactions REPLICA IDENTITY FULL;`.

### Issue 4: Photo/Video upload returns `413` or `403 Unauthorized`
- **413 Payload Too Large**: File exceeds 15 MiB (`15,728,640` bytes) or upload mistakenly went through a Vercel/Next.js API route instead of directly to Supabase Storage.
- **403 Unauthorized**: Object path did not follow `{conversation_id}/{auth_uid}/{filename}` or user is not a member of `{conversation_id}`.

### Issue 5: Light/Dark mode flickers on refresh or causes Next.js hydration mismatch
- **Fix**: Ensure `<html>` in `src/app/layout.tsx` includes `suppressHydrationWarning`, `ThemeProvider` wraps the app, and any icon reading `resolvedTheme` waits for `mounted === true` in `useEffect`.
