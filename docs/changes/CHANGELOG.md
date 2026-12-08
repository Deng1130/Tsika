# Changelog

All notable changes, database migrations, architectural decisions, and phase completions for **Tsika** are recorded in this file.

> **Rule**: Never mark unimplemented features as completed. Only record changes actually created and verified in the repository.

---

## [Phase 08] — Testing, Security Audit & Final Documentation (2026-12-08)

### Added
- **Testing Infrastructure**:
  - Installed `vitest` (`^3.2.7`) and `@playwright/test` (`1.65.2`) in `package.json` with `test`, `test:watch`, and `test:e2e` scripts.
  - Added `vitest.config.ts` (`@/*` alias) and `playwright.config.ts` (`desktop-chromium` `1280x800` and `mobile-chromium` `390x844` using `channel: "chrome"`).
- **Unit & Integration Tests (`tests/unit/`)**:
  - `tests/unit/auth-and-profile.test.ts`: `loginSchema`, `signupSchema`, `forgotPasswordSchema`, `resetPasswordSchema`, `usernameSchema` (`@` stripping, 3–24 chars, `[a-zA-Z0-9_]`), `avatarFileSchema` (5 MiB limit & MIME), and `searchUsersByUsername` query sanitization.
  - `tests/unit/message-validation.test.ts`: `messageContentSchema`, `sendMessageSchema` (reply UUIDs), `sendMediaMessageSchema` (15 MB boundary), `toggleReactionSchema`, and `createGroupSchema` / `updateGroupSchema`.
  - `tests/unit/media-validation.test.ts`: exact `15,728,640` bytes (`15 MiB`) boundary pass/fail, `0` byte rejection, and image/video MIME whitelist checks.
  - `tests/unit/reactions-and-themes.test.ts`: `groupReactions` aggregation, `toggleReaction` insert/delete service logic, and all 6 Light/Dark conversation theme palettes + normalization.
- **Playwright E2E Specs (`tests/e2e/`)**:
  - `tests/e2e/public-and-auth-guards.spec.ts`: landing page rendering & zero horizontal overflow, Light/Dark mode toggle & reload persistence, `/chat` & `/onboarding/username` unauthenticated redirects to `/login`, and `/login` & `/signup` Google OAuth/form rendering across desktop (`1280x800`) and mobile (`390x844`).
  - `tests/e2e/authenticated-chat.spec.ts`: credential-gated authenticated flow (login, `@username` search, 1:1/group navigation, mobile Back button, messaging) controlled via `.env.test.local` (`TEST_USER_A_EMAIL`, `TEST_USER_A_PASSWORD`).
- **Modular Helper & Lint Fixes**:
  - Extracted `groupReactions` from `src/components/chat/ReactionBar.tsx` into `src/lib/reactions.ts` for shared UI + unit test coverage.
  - Fixed `react-hooks/set-state-in-effect` ESLint errors in `src/components/auth/UsernameInputField.tsx` and `src/components/chat/UsernameSearchDialog.tsx` by deriving synchronous states from debounced values.

### Verified
- `npm run typecheck` -> passed (0 errors).
- `npm run lint` -> passed (0 errors).
- `npm test` -> passed (4 files, 20 tests).
- `npm run test:e2e` -> 8 passed (4 desktop + 4 mobile), 2 skipped (credential-gated `authenticated-chat.spec.ts` awaiting `.env.test.local`).
- `npm run build` -> passed (Next.js 16.5.0 Turbopack production build) and `.next/static/` scan confirmed zero `service_role` / secret references.
- Security & RLS code/migration audit confirmed RLS enabled on all 6 tables (`profiles`, `conversations`, `conversation_members`, `messages`, `message_reactions`, `conversation_preferences`), `validate_message_reply_same_conversation()` trigger, `protect_immutable_columns()` trigger, private `conversation-media` bucket (`public = false`, 15 MiB limit), and zero email exposure in `profiles`.

---

## [Phase 07] — Conversation Themes, Light/Dark Mode & UI Refinement (2026-12-08)

### Added
- **Database Migration (`supabase/migrations/20261208100000_conversation_preferences.sql`)**:
  - Created `public.conversation_preferences` (`(conversation_id, user_id)` composite PK, `theme` CHECK `IN ('blue', 'purple', 'pink', 'green', 'orange', 'red')` DEFAULT `'blue'`, `updated_at`), `set_updated_at()` trigger, and `SELECT`/`INSERT`/`UPDATE` RLS policies enforcing `auth.uid() = user_id AND is_conversation_member(conversation_id, auth.uid())`.
- **Theme System, Hook & Service**:
  - `src/lib/themes.ts`: defined all 6 WCAG AA-verified (`>= 4.5:1`) Light & Dark mode palettes (`blue`, `purple`, `pink`, `green`, `orange`, `red`) and normalization helpers.
  - `src/app/globals.css`: added `--chat-bubble-own`, `--chat-bubble-own-text`, `--chat-accent`, `--chat-accent-foreground`, `--chat-accent-soft`, `--chat-ring` CSS variables and `[data-chat-theme="..."]` Light/Dark selectors.
  - `src/hooks/useConversationTheme.ts` & `src/components/chat/ConversationThemeContext.tsx`: optimistic per-conversation theme state with rollback on error and instant sidebar sync.
  - `src/services/conversation.service.ts`, `src/types/database.ts`, `src/types/chat.ts`: loaded per-conversation themes in `listUserConversations` and `getConversationDetails`, and added `upsertConversationTheme`.
- **UI Components & Responsive/Contrast Polish**:
  - `src/components/settings/ThemePicker.tsx`: accessible 6-swatch `radiogroup` selector with active check state and per-user group indicator.
  - Wired `ThemePicker` into `ConversationSettingsSheet.tsx` and applied `--chat-*` CSS variables across `ConversationView.tsx`, `ConversationSidebar.tsx`, `ChatHeader.tsx`, `MessageBubble.tsx`, `ReplyPreview.tsx`, `ReactionBar.tsx`, and `MessageComposer.tsx`.
  - Added `[overflow-wrap:anywhere]` and `min-w-0` bubble constraints in `MessageBubble.tsx` to prevent long-URL horizontal overflow on mobile viewports.

---

## [Phase 06] — Photo & Video Sharing (15 MB Private Storage) (2026-12-07)

### Added
- **Database & Storage Migration (`supabase/migrations/20261207150000_conversation_media_storage.sql`)**:
  - Configured private `conversation-media` bucket (`public = false`, `file_size_limit = 15728640`, MIME whitelist for `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `video/mp4`, `video/webm`, `video/quicktime`).
  - Added `storage.objects` RLS policies (`SELECT`, `INSERT`, `DELETE`) validating `bucket_id = 'conversation-media'`, valid UUID first folder segment with `is_conversation_member(...)`, and second folder segment `= auth.uid()::text` on `INSERT`/`DELETE`.
- **Validations, Services & Hooks**:
  - `src/lib/validations/media.schema.ts`: 15 MiB (`15,728,640` bytes) and MIME type validation with user-friendly error messages and file size formatting.
  - `src/lib/validations/message.schema.ts` & `src/services/message.service.ts`: added `sendMediaMessageSchema` and `sendMediaMessage` for `image`/`video` message inserts with optional captions and replies.
  - `src/services/media.service.ts`: direct browser-to-Supabase Storage upload via `XMLHttpRequest` (`xhr.upload.onprogress`, `AbortSignal` cancellation, user JWT), orphaned object cleanup (`deleteConversationMedia`), and batch/single 1-hour signed URL helpers (`getSignedMediaUrls`, `getSignedMediaUrl`).
  - `src/hooks/useMediaUpload.ts`, `src/hooks/useSignedMediaUrls.ts`, and `registerSentMessage` in `src/hooks/useRealtimeMessages.ts`.
- **Modular Media UI Components & Chat Integration**:
  - `src/components/media/MediaPickerButton.tsx` (client-side 15 MB + MIME validation before preview).
  - `src/components/media/MediaPreviewModal.tsx` (pre-send image/video preview with `URL.createObjectURL` cleanup, optional caption, `0–100%` progress bar, Cancel, and Retry on failure).
  - `src/components/media/MessageMediaViewer.tsx` (signed URL image thumbnail + click-to-zoom lightbox dialog, inline `<video controls preload="metadata" playsInline>` player, loading skeleton, and automatic one-time signed URL refresh + manual reload on error).
  - Updated `MessageComposer.tsx`, `MessageBubble.tsx`, `MessageList.tsx`, and `ConversationView.tsx`.

---

## [Phase 05] — Real-Time Messaging, Replies & Emoji Reactions (2026-12-07)

### Added
- **Database Migration (`supabase/migrations/20261207140000_messages_and_reactions.sql`)**:
  - Created `public.messages` (`id`, `conversation_id`, `sender_id`, `reply_to_message_id`, `content`, `message_type`, `media_path`, `media_mime_type`, `media_size_bytes`, `created_at`, `updated_at`, `deleted_at`) with content/media check constraint, 15 MiB size limit check, and `messages_conv_created_idx` keyset pagination index.
  - Created `public.message_reactions` (`id`, `message_id`, `user_id`, `emoji`, `created_at`) with `UNIQUE (message_id, user_id, emoji)` and `ALTER TABLE public.message_reactions REPLICA IDENTITY FULL`.
  - Added `validate_message_reply_same_conversation()`, `bump_conversation_last_message_at()` (`SECURITY DEFINER`), `messages_set_updated_at`, and extended `protect_immutable_columns()` to guard `messages.conversation_id`, `messages.sender_id`, and `messages.created_at`.
  - Enabled RLS policies and grants for `messages` and `message_reactions`, and added both tables to `supabase_realtime`.
- **Validations, Types, Service & Hook**:
  - `src/lib/validations/message.schema.ts`, updated `src/types/database.ts` and `src/types/chat.ts`.
  - `src/services/message.service.ts` (`fetchMessagesPage`, `fetchMessagesSince`, `fetchMessageById`, `sendMessage`, `softDeleteMessage`, `toggleReaction`).
  - `src/hooks/useRealtimeMessages.ts` (optimistic sends, ID deduplication, keyset pagination, Realtime `messages`/`message_reactions` sync, and visibility/reconnect catch-up).
- **Modular Chat UI Components**:
  - `src/components/ui/popover.tsx`.
  - `src/components/chat/MessageList.tsx`, `src/components/chat/MessageBubble.tsx`, `src/components/chat/ReplyPreview.tsx`, `src/components/chat/ReactionBar.tsx`, `src/components/chat/ReactionPicker.tsx`, `src/components/chat/MessageComposer.tsx`.
  - Wired `src/components/chat/ConversationView.tsx` with live messaging, replies, reactions, and read-marker updates.

---

## [Phase 04] — Conversation Management & Database Foundation (2026-12-07)

### Added
- **Database Migration (`supabase/migrations/20261207130000_conversations_and_members.sql`)**:
  - Created `public.conversations` (`id`, `type`, `name`, `avatar_url`, `direct_pair_key` with partial unique index `conversations_direct_pair_key_uidx`, `created_by`, `last_message_at`, timestamps) and `conversations_set_updated_at` trigger.
  - Created `public.conversation_members` (`(conversation_id, user_id)` PK, `role` in `('owner','admin','member')`, `joined_at`, `last_read_at`).
  - Added `SECURITY DEFINER` RLS helpers (`is_conversation_member`, `is_conversation_admin`, `is_conversation_owner` with `SET search_path = public`).
  - Added `protect_immutable_columns()` `BEFORE UPDATE` trigger on `conversations` and `conversation_members`.
  - Added atomic RPCs: `create_private_conversation`, `create_group_conversation`, `mark_conversation_read`, and `update_member_role`.
  - Enabled RLS with full `SELECT`/`INSERT`/`UPDATE`/`DELETE` policies, added group avatar policies on `avatars/group-{conversation_id}/...`, and added `conversations` & `conversation_members` to `supabase_realtime`.
- **Types, Validations, Services & Hook**:
  - `src/lib/validations/conversation.schema.ts`, `src/types/chat.ts`, updated `src/types/database.ts`.
  - `src/services/conversation.service.ts` (`listUserConversations`, `getConversationDetails`, `createPrivateConversation`, `createGroupConversation`, `updateGroupName`, `uploadGroupAvatar`, `addGroupMembers`, `removeGroupMember`, `updateMemberRole`, `leaveGroupConversation`, `deleteGroupConversation`, `markConversationRead`).
  - `src/hooks/useConversationsInbox.ts` (Realtime inbox subscription + focus refresh).
- **Responsive Chat Shell, Dialogs & Group Management UI**:
  - `src/components/ui/sheet.tsx`.
  - `src/app/(protected)/chat/layout.tsx`, `src/app/(protected)/chat/page.tsx`, `src/app/(protected)/chat/[conversationId]/page.tsx`.
  - `src/components/chat/ChatLayoutShell.tsx`, `ConversationSidebar.tsx`, `NewChatDialog.tsx`, `NewGroupDialog.tsx`, `ChatHeader.tsx`, `ConversationView.tsx`.
  - `src/components/settings/ConversationSettingsSheet.tsx`, `GroupParticipantsPanel.tsx`.

### Fixed
- Added `supabase/migrations/20261207131500_fix_create_private_conversation_on_conflict.sql` (and updated `20261207130000_conversations_and_members.sql`) so `create_private_conversation` uses `ON CONFLICT (direct_pair_key) WHERE direct_pair_key IS NOT NULL DO NOTHING` to match the partial unique index `conversations_direct_pair_key_uidx`.

### Verified
- `eslint` on all Phase 04 files passed with 0 errors.
- `npm run typecheck` passed with 0 errors.
- `npm run build` passed (Next.js 16.5.0 Turbopack compiled `/chat` and `/chat/[conversationId]` cleanly).
- Note: `npx supabase db push` and live multi-user Supabase verification remain pending user execution.

## [Phase 03] — Authentication, User Profiles & Username System (2026-12-07)

### Added
- **Database Migration (`supabase/migrations/20261207120000_profiles_and_auth.sql`)**:
  - Created `public.profiles` (`id`, `username`, `display_name`, `avatar_url`, `created_at`, `updated_at`) with **no `email` column**.
  - Added case-insensitive unique index `profiles_username_lower_uidx` on `(lower(username)) WHERE username IS NOT NULL`.
  - Added `set_updated_at()` and `handle_new_user()` triggers (never deriving `username` from email).
  - Added `check_username_available(p_username text)` and `search_users_by_username(p_query text)` RPCs.
  - Enabled RLS on `public.profiles` (`SELECT` for authenticated users on onboarded/own profiles, `UPDATE` for `auth.uid() = id`).
  - Created `avatars` Storage bucket (5 MiB limit, JPEG/PNG/WebP/GIF) and user-scoped `storage.objects` policies.
- **Types, Validations, Services & Hook**:
  - `src/types/database.ts`, `src/types/profile.ts`.
  - `src/lib/validations/auth.schema.ts`, `src/lib/validations/profile.schema.ts`.
  - `src/services/auth.service.ts` (`signUpWithEmail`, `signInWithEmail`, `signInWithGoogle`, `requestPasswordReset`, `updatePassword`, `signOut`).
  - `src/services/profile.service.ts` (`getMyProfile`, `checkUsernameAvailable`, `updateMyProfile`, `uploadAvatar`, `searchUsersByUsername`).
  - `src/hooks/useDebounce.ts` (300 ms debounce helper).
- **Middleware, Auth Callback & UI Routes**:
  - Updated `src/lib/supabase/middleware.ts` to protect `/chat` and `/onboarding/username`, enforce the `@username` gate, and redirect authenticated users away from `/login` and `/signup`.
  - Added `src/app/auth/callback/route.ts` for PKCE code exchange and `/onboarding/username` routing.
  - Added `src/components/ui/dialog.tsx` and `src/components/ui/badge.tsx`.
  - Added auth components (`LoginForm`, `SignupForm`, `ForgotPasswordForm`, `ResetPasswordForm`, `GoogleAuthButton`, `UsernameInputField`, `UsernameOnboardingForm`) and routes (`/login`, `/signup`, `/forgot-password`, `/reset-password`, `/onboarding/username`).
  - Added `src/app/(protected)/layout.tsx`, `src/app/(protected)/chat/page.tsx`, `src/components/chat/ChatPlaceholderShell.tsx`, `src/components/chat/UsernameSearchDialog.tsx`, and `src/components/settings/ProfileSettingsDialog.tsx`.

### Verified
- `npm run typecheck` passed with 0 errors.
- `npm run lint` passed with 0 errors.
- `npm run build` was blocked in the sandbox by a loopback TCP restriction (`connect EPERM 127.0.0.1` for `@tailwindcss/turbopack`); local build & `npx supabase db push` + end-to-end auth flow verification remain pending user execution.

## [Phase 02] — Project Initialization and Infrastructure Setup (2026-12-07)

### Added
- **Next.js App Router + TypeScript + Tailwind CSS v4 Baseline**:
  - `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `components.json`, `.gitignore` (`!.env.example` and `/supabase/.temp` added).
  - Installed approved packages: `@supabase/supabase-js`, `@supabase/ssr`, `next-themes`, `zod`, `lucide-react`.
  - Added `typecheck` (`tsc --noEmit`), `lint`, and `build` scripts in `package.json`.
- **shadcn/ui Foundational Primitives (`src/components/ui/`)**:
  - Initialized `shadcn/ui` (`radix-nova`) and added `button.tsx`, `input.tsx`, `card.tsx`, `label.tsx`, `sonner.tsx`, `avatar.tsx`, `skeleton.tsx`, plus `src/lib/utils.ts`.
- **Environment Validation & Supabase SSR Helpers**:
  - `.env.example` and `src/lib/env.ts` (Zod validation strictly for `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`, plus `hasSupabaseEnv()` check).
  - `src/lib/supabase/client.ts` (`createBrowserClient`), `src/lib/supabase/server.ts` (`createServerClient` with async `cookies()`), `src/lib/supabase/middleware.ts` (`updateSession`), and `src/middleware.ts`.
- **Tsika Brand Shell & Theme System**:
  - `src/components/brand/TsikaLogo.tsx`, `src/components/brand/ThemeProvider.tsx`, `src/components/brand/ThemeModeToggle.tsx`.
  - `src/app/globals.css` (Light/Dark CSS variables, `color-scheme`, Tailwind v4 `@theme inline` font mappings) and `src/app/layout.tsx` (`Plus Jakarta Sans`, `Geist Mono`, `suppressHydrationWarning`, `ThemeProvider`, `Toaster`).
  - `src/app/page.tsx` (clean Phase 02 infrastructure status landing page).
- **Supabase CLI Initialization**:
  - `supabase/config.jsonc` created via `npx supabase init`.

### Updated
- `docs/system-blueprint/02-system-architecture.md` and `docs/system-blueprint/09-routes-and-components.md` to match `supabase/config.jsonc`, Tailwind v4 CSS variables, and `ThemeProvider.tsx`.

### Verified
- `npm run typecheck` passed with 0 errors.
- `npm run lint` passed with 0 errors.
- `npm run build` (`next build` with Turbopack) exited with code 0 without requiring `.env.local` secrets.
- `npm run start` booted on `http://localhost:3000`; browser visual verification via Chrome DevTools could not run because Chrome remote debugging (`DevToolsActivePort`) was not enabled on the machine.

---

## [Phase 01] — Project Analysis, Architecture & Documentation (2026-12-07)

### Added
- **Project Guardrails & Workflow Skill**:
  - `GEMINI.md` — permanent Antigravity rules enforcing documentation-first navigation, modular boundaries, SQL migration discipline, and secret safety.
  - `.agents/skills/messaging-project-guide/SKILL.md` — 8-step reusable workflow skill for economical file inspection, safe implementation, testing, and doc synchronization.
- **Centralized System Blueprint (`docs/system-blueprint/`)**:
  - `README.md` — routing index and high-level system map.
  - `01-project-overview.md` — product scope, 11 core capabilities, explicit V1 non-goals, beginner glossary.
  - `02-system-architecture.md` — Next.js App Router + Supabase topology, approved companion packages, canonical folder structure, env var map, 8-phase roadmap.
  - `03-database-schema.md` — normalized 6-table PostgreSQL ERD, constraints, keyset indexes, triggers (`protect_immutable_columns`, reply validation, timestamps), and atomic RPC specs.
  - `04-security-and-rls.md` — zero-trust RLS matrix, `SECURITY DEFINER` recursion-prevention helpers, Storage bucket RLS policies, and column-immutability protections.
  - `05-authentication-and-profiles.md` — Email/Password, Password Reset, Google OAuth + mandatory `/onboarding/username` gate, username-only search, privacy rules.
  - `06-messaging-and-realtime.md` — deterministic 1:1 `direct_pair_key` flow, group roles/admin matrix, keyset pagination, reply quotes, emoji reaction toggles, Realtime CDC & `REPLICA IDENTITY FULL`.
  - `07-storage-and-media.md` — private `conversation-media` bucket (15 MiB limit, allowed MIME types), `avatars` bucket, direct browser-to-Storage upload flow (avoiding Vercel's 4.5 MB payload cap), XHR progress tracking, signed URL caching.
  - `08-ui-design-system.md` — original Tsika brand identity, Light/Dark mode via `next-themes`, 6 WCAG AA-verified per-user conversation accent themes, desktop split vs. mobile single-pane navigation.
  - `09-routes-and-components.md` — App Router route map, component tree, hooks, services, validations, and types boundaries.
  - `10-setup-and-deployment.md` — beginner step-by-step setup for Supabase, Google Cloud OAuth, CLI migrations, GitHub, and Vercel.
  - `11-testing-and-troubleshooting.md` — 15-area test verification matrix, phase gate rule, and beginner troubleshooting runbooks.
- **Change Tracking & Decision Records (`docs/changes/`)**:
  - `CHANGELOG.md`, `CURRENT_STATUS.md`, `KNOWN_ISSUES.md`, and ADRs `0001`–`0004`.
- **Executable Phase Prompts (`docs/phase-prompts/`)**:
  - `README.md` and self-contained prompts for Phases `01` through `08`.

### Verified
- Verified all required Phase 01 deliverables exist and align across blueprint, security, and phase prompt files; verified zero premature application code was generated.
