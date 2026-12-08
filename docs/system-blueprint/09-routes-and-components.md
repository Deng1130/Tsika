# 09 — Route Map, Components, Hooks & Services

## 1. App Router Page Map (`src/app/`)

Pages remain thin: they verify auth/params (Server Component) or compose feature components (Client Component) without embedding raw SQL or giant monoliths.

| Route | Auth Required? | Purpose | Primary Components Rendered |
| :--- | :---: | :--- | :--- |
| `/` | No | Smart entry: redirects authenticated onboarded users -> `/chat`, un-onboarded -> `/onboarding/username`, guests -> `/login` (or clean Tsika landing card with Login/Sign Up). | `BrandLogo`, `ThemeToggle`, CTA links |
| `/login` | Public (guest only) | Email/password login + "Continue with Google" + link to `/forgot-password` and `/signup`. | `LoginForm`, `GoogleAuthButton` |
| `/signup` | Public (guest only) | Email/password registration with live `@username` availability check + optional `display_name`. | `SignupForm`, `GoogleAuthButton` |
| `/forgot-password` | Public | Sends Supabase password reset email. | `ForgotPasswordForm` |
| `/reset-password` | Recovery session | Sets new password after clicking email reset link. | `ResetPasswordForm` |
| `/auth/callback` | Route Handler | Exchanges OAuth/recovery `code` for cookie session; routes to `/onboarding/username` if `username IS NULL`, else `next` / `/chat`. | Server Route Handler (`route.ts`) |
| `/onboarding/username` | Auth required (`username IS NULL`) | Mandatory gate after Google OAuth (or incomplete profile) to pick a unique `@username` and optional `display_name`. | `UsernameOnboardingForm` |
| `/chat` | Auth + Username required | Desktop: sidebar + friendly empty-state panel ("Select or start a conversation"). Mobile: full-screen conversation list. | `ChatLayoutShell`, `ConversationSidebar`, `EmptyChatState` |
| `/chat/[conversationId]` | Auth + Username + Member | Active 1:1 or group conversation thread, realtime updates, replies, reactions, 15 MB media sharing, and settings drawer. | `ConversationView`, `MessageList`, `MessageComposer`, `ConversationSettingsSheet` |

---

## 2. Component Architecture (`src/components/`)

| Directory | Component | Responsibility |
| :--- | :--- | :--- |
| **`ui/`** | `button`, `input`, `avatar`, `dialog`, `sheet`, `popover`, `dropdown-menu`, `scroll-area`, `badge`, `tooltip`, `skeleton`, `sonner`/`toast` | Official shadcn/ui Radix primitives owned inside the repo. |
| **`brand/`** | `TsikaLogo.tsx` | Original Tsika SVG icon + wordmark. |
| | `ThemeProvider.tsx` | `next-themes` provider (`attribute="class"`, `defaultTheme="system"`, `enableSystem`). |
| | `ThemeModeToggle.tsx` | Light / Dark mode switcher using `next-themes` (auto-reverts to System when matching OS). |
| **`auth/`** | `LoginForm.tsx`, `SignupForm.tsx`, `ForgotPasswordForm.tsx`, `ResetPasswordForm.tsx` | Form validation with Zod + error alerts + loading states. |
| | `GoogleAuthButton.tsx` | Triggers `signInWithOAuth('google')`. |
| | `UsernameOnboardingForm.tsx` | Live debounced username availability check & save. |
| **`chat/`** | `ChatLayoutShell.tsx` | Responsive desktop split / mobile single-pane wrapper. |
| | `ConversationSidebar.tsx` | Header, user profile trigger, search trigger, group button, `ConversationListItem[]`. |
| | `NewChatDialog.tsx` | Username-only search modal to start/open a 1:1 conversation. |
| | `NewGroupDialog.tsx` | Group name, optional avatar, multi-user `@username` picker. |
| | `ChatHeader.tsx` | Mobile back button, conversation avatar/title, settings drawer trigger. |
| | `ConversationView.tsx` | Active conversation wrapper managing header, realtime metadata sync, read marking, and settings sheet. |
| | `MessageList.tsx` | Keyset "Load older" trigger, grouped message bubbles, auto-scroll on new bottom messages. |
| | `MessageBubble.tsx` | Sender label (in groups), quoted reply preview, text/media content, timestamp, hover action bar (Reply, React, Soft-Delete). |
| | `ReplyPreview.tsx` | Quoted parent message snippet with deleted-message fallback and jump-to-parent scroll. |
| | `ReactionBar.tsx` & `ReactionPicker.tsx` | Grouped reaction pills with counts/reactor tooltips & quick emoji picker. |
| | `MessageComposer.tsx` | Reply preview banner, media attachment preview trigger, auto-growing textarea, Enter-to-send. |
| **`media/`** | `MediaPickerButton.tsx` | File input validating `<= 15 MB` and allowed image/video MIME types. |
| | `MediaPreviewModal.tsx` | Pre-send preview (`<img>` or `<video controls>`) + caption + upload progress bar + retry on failure. |
| | `MessageMediaViewer.tsx` | Authorized signed-URL image thumbnail + lightbox modal and inline `<video controls>` player. |
| **`settings/`** | `ProfileSettingsDialog.tsx` | Edit own `display_name`, `@username` (with uniqueness check), and profile avatar, plus Logout button. |
| | `ConversationSettingsSheet.tsx` | Drawer containing `ThemePicker` (6 accent themes) + `GroupParticipantsPanel` (for groups). |
| | `ThemePicker.tsx` | Visual 6-swatch accent theme selector (`blue`, `purple`, `pink`, `green`, `orange`, `red`). |
| | `GroupParticipantsPanel.tsx` | View members/roles, edit group name/avatar, add/remove members, promote/demote, leave/delete group. |

---

## 3. Custom Hooks (`src/hooks/`)

| Hook | Responsibility |
| :--- | :--- |
| `useRealtimeMessages(conversationId)` | Manages active conversation message state, optimistic sends, keyset pagination, `messages` & `message_reactions` WebSocket subscriptions, and tab-focus catch-up sync. |
| `useConversationsInbox(userId)` | Subscribes to sidebar `conversations` and `conversation_members` updates so new chats and latest timestamps appear immediately. |
| `useConversationTheme(conversationId, initialTheme)` | Holds active per-conversation theme state, applies optimistic updates, and persists via `conversation.service.ts`. |
| `useMediaUpload()` | Handles client validation, XHR upload progress (`0–100%`), cancellation, and error/retry state for 15 MB photos/videos. |
| `useSignedMediaUrls(paths)` | Batch-fetches and caches 1-hour Supabase signed URLs for private `conversation-media` paths. |
| `useDebounce(value, delayMs)` | Debounces username search inputs (300 ms). |

---

## 4. Services, Validations & Types (`src/services/`, `src/lib/`, `src/types/`)

- **`src/services/`** (no React/JSX inside; pure TypeScript functions accepting a Supabase client):
  - `auth.service.ts`: signup, login, Google OAuth, password reset, logout.
  - `profile.service.ts`: fetch own profile, check username availability, update username/display name/avatar, search users by `@username`.
  - `conversation.service.ts`: list user conversations with last message & theme, `createPrivateConversation`, `createGroupConversation`, update group info, manage members/roles, `upsertConversationTheme`, `markConversationRead`.
  - `message.service.ts`: paginated `fetchMessages`, `sendMessage`, `softDeleteMessage`, `toggleReaction`.
  - `media.service.ts`: upload chat media with XHR progress, upload avatars, `getSignedMediaUrls`.
- **`src/lib/` & `src/lib/validations/`**:
  - `reactions.ts` (`groupReactions` aggregator), `themes.ts` (6 Light/Dark accent palettes & normalizers), `env.ts`.
  - `auth.schema.ts`, `profile.schema.ts`, `conversation.schema.ts`, `message.schema.ts`, `media.schema.ts`.
- **`tests/`**:
  - `tests/unit/` (`vitest`): `auth-and-profile.test.ts`, `message-validation.test.ts`, `media-validation.test.ts`, `reactions-and-themes.test.ts`.
  - `tests/e2e/` (`@playwright/test`): `public-and-auth-guards.spec.ts`, `authenticated-chat.spec.ts`.
- **`src/types/`**:
  - `database.ts` (Supabase generated/typed schema) and `chat.ts` (hydrated UI models like `MessageWithRelations`, `ConversationSummary`, `ConversationTheme`).
