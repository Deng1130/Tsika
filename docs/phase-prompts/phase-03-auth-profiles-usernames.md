# Phase 03 — Authentication, User Profiles and Username System

**Dependencies**: Requires **Phase 02** to be complete (including `.env.local` connected to your Supabase project). Must pass before starting **Phase 04**.

## Copy-Pasteable Prompt

```markdown
# Execute Tsika Phase 03: Authentication, User Profiles and Username System

## 1. Phase Title & Objective
**Phase 03 — Authentication, User Profiles and Username System**
Objective: Implement `public.profiles` via versioned SQL migrations, full Email/Password authentication (signup, login, logout, forgot/reset password), Google OAuth login with a mandatory `/onboarding/username` gate, case-insensitive unique `@username` validation, username-only user discovery, and profile editing.

**Dependencies**: Phase 02 must be complete and `.env.local` configured. Phase 04 depends on this phase.

## 2. Context from the Overall Project
Tsika users can sign up with Email/Password or Google OAuth. Google email addresses must NEVER become public usernames; new Google users are forced through `/onboarding/username` before reaching `/chat`. Public user search works strictly by `@username` (never email or display name), and `email` is never exposed in `public.profiles`.

## 3. Relevant Blueprint Documents to Consult
1. `GEMINI.md` and `.agents/skills/messaging-project-guide/SKILL.md`
2. `docs/system-blueprint/README.md` & `docs/changes/CURRENT_STATUS.md`
3. `docs/system-blueprint/03-database-schema.md` (Section `profiles`, `handle_new_user`, `check_username_available`, `search_users_by_username`)
4. `docs/system-blueprint/04-security-and-rls.md` (`profiles` & `avatars` RLS)
5. `docs/system-blueprint/05-authentication-and-profiles.md`
6. `docs/system-blueprint/09-routes-and-components.md`

## 4. Specific Tasks to Accomplish
1. Create migration `supabase/migrations/<timestamp>_profiles_and_auth.sql`:
   - `public.profiles` table (`id`, `username`, `display_name`, `avatar_url`, `created_at`, `updated_at`) — NO `email` column.
   - Case-insensitive unique index `profiles_username_lower_uidx` on `(lower(username)) WHERE username IS NOT NULL`.
   - `set_updated_at()` trigger and `handle_new_user()` trigger on `auth.users`.
   - `check_username_available(p_username text)` RPC (returns `boolean` only).
   - `search_users_by_username(p_query text)` RPC (searches `username` only, excludes caller, excludes `NULL` usernames, returns safe public fields).
   - `avatars` Storage bucket (`5 MiB`, image MIME types) and user-scoped `storage.objects` RLS policies.
   - Enable RLS on `public.profiles` (`SELECT` for authenticated users, `UPDATE` for `auth.uid() = id`).
2. Create Zod schemas (`src/lib/validations/auth.schema.ts`, `profile.schema.ts`) and TypeScript types (`src/types/database.ts`, `profile.ts`).
3. Create service modules (`src/services/auth.service.ts`, `src/services/profile.service.ts`).
4. Implement routes & UI components:
   - `/login`, `/signup`, `/forgot-password`, `/reset-password`
   - `/auth/callback/route.ts` (PKCE code exchange + redirect to `/onboarding/username` if `username IS NULL`)
   - `/onboarding/username` (mandatory gate for users missing a username)
   - `/chat` protected placeholder shell (`src/app/(protected)/layout.tsx` + `src/app/(protected)/chat/page.tsx`) with Profile Settings dialog (edit `username`, `display_name`, upload avatar, and Logout) + Username Search preview/dialog.
5. Update `src/middleware.ts` so unauthenticated users cannot access `/chat` or `/onboarding/username`, and onboarded users are redirected cleanly away from auth pages.

## 5. Technical Implementation Instructions
- Keep `auth.service.ts` separate from `profile.service.ts` and never put raw queries inside React components.
- Debounce username availability checks (`useDebounce`, 300 ms).
- Handle both Supabase Email Confirmation ON ("Check your inbox") and OFF (immediate redirect) cleanly on `/signup`.
- Provide exact beginner instructions to run `npx supabase db push` and configure Google Cloud OAuth + Supabase Redirect URLs per `10-setup-and-deployment.md`.

## 6. Database Modifications
- New SQL migration file in `supabase/migrations/` creating `public.profiles`, indexes, triggers, RPCs, RLS policies, and `avatars` Storage bucket/policies.

## 7. Security Considerations
- `public.profiles` MUST NOT contain an `email` column.
- `search_users_by_username` MUST NOT match against `display_name` or `auth.users.email`.
- Protected routes (`/chat/**`, `/onboarding/username`) enforced both in `src/middleware.ts` AND in Server Component layouts (`(protected)/layout.tsx`).
- Users cannot edit another user's profile (`auth.uid() = id`).

## 8. Files & Components Expected to Be Created or Modified
- `supabase/migrations/<timestamp>_profiles_and_auth.sql`
- `src/types/database.ts`, `src/types/profile.ts`
- `src/lib/validations/auth.schema.ts`, `profile.schema.ts`
- `src/services/auth.service.ts`, `profile.service.ts`
- `src/hooks/useDebounce.ts`
- `src/middleware.ts`
- `src/app/(auth)/login/page.tsx`, `signup/page.tsx`, `forgot-password/page.tsx`, `reset-password/page.tsx`
- `src/app/auth/callback/route.ts`
- `src/app/(protected)/layout.tsx`, `onboarding/username/page.tsx`, `chat/page.tsx`
- `src/components/auth/*`, `src/components/settings/ProfileSettingsDialog.tsx`

## 9. Testing & Verification Requirements
- Run `npm run typecheck`, `npm run lint`, `npm run build`.
- Test/verify:
  1. Email signup, logout, login, session persistence on refresh, forgot/reset password.
  2. Google OAuth lands on `/onboarding/username` when `username IS NULL`, blocks `/chat` until username is chosen, and never sets email as username.
  3. Case-insensitive uniqueness: `@Alex` fails if `@alex` exists (during signup, onboarding, and profile update).
  4. Username search finds `@username` matches and returns 0 results for email addresses or display names.

## 10. Acceptance Criteria
- [ ] Migration applied cleanly via `npx supabase db push`.
- [ ] Email/password auth, password reset, logout, and Google OAuth + username gate all work end-to-end.
- [ ] Profile displays and edits `username`, `display_name`, avatar, and shows account creation date.
- [ ] Zero email exposure in public queries or UI.

## 11. Documentation Updates Required
- Update `docs/changes/CHANGELOG.md` and `docs/changes/CURRENT_STATUS.md`.
- Update `docs/system-blueprint/03`, `04`, `05`, or `09` if any schema or route details changed.

## 12. What Must NOT Be Changed or Built
- Do NOT create `conversations`, `messages`, `message_reactions`, or media sharing yet (Phases 04–06).
- Do NOT bypass RLS using `SUPABASE_SERVICE_ROLE_KEY`.

## 13. Completion Report Format
Report:
1. Summary of auth & profile implementation.
2. Migrations and files created/modified.
3. Static checks and functional test results observed.
4. Any manual Supabase/Google dashboard steps required from the user.
5. Blueprint/change log updates and Phase 04 readiness.
```
