---
name: messaging-project-guide
description: >-
  Standard operating procedure for planning, implementing, debugging, testing,
  and documenting changes in the Tsika messaging application without scanning
  the entire codebase unnecessarily. Use on any feature, bugfix, migration, or
  refactor task in Tsika.
---

# Tsika Messaging Project Guide

Follow this 8-step procedure whenever working on Tsika. It keeps context usage small, protects security boundaries, and ensures documentation stays synchronized with code.

## Step 1: Understand the Requested Change
1. Identify the exact goal, affected user flow (e.g., Auth, Profiles, Conversations, Realtime, Media, Themes, Deployment), and acceptance criteria.
2. Check [`docs/changes/CURRENT_STATUS.md`](../../../docs/changes/CURRENT_STATUS.md) to confirm the current development phase and whether prerequisite phases are already complete.
3. Check [`docs/changes/KNOWN_ISSUES.md`](../../../docs/changes/KNOWN_ISSUES.md) to see if the task relates to a documented limitation or existing issue.

## Step 2: Consult Only Relevant System Blueprint Docs
1. Read [`docs/system-blueprint/README.md`](../../../docs/system-blueprint/README.md) to map the task to **only** the 1–3 relevant blueprint files:
   - Architecture / folder layout -> `02-system-architecture.md`
   - Tables / indexes / triggers / RPCs -> `03-database-schema.md`
   - Permissions / RLS / auth boundaries -> `04-security-and-rls.md`
   - Sign up / OAuth / username search -> `05-authentication-and-profiles.md`
   - 1:1 & group chat / replies / reactions / realtime -> `06-messaging-and-realtime.md`
   - 15 MB photo & video uploads / signed URLs -> `07-storage-and-media.md`
   - Brand, 6 themes, dark mode, responsive UI -> `08-ui-design-system.md`
   - Routes, pages, components, hooks -> `09-routes-and-components.md`
   - Env vars, Supabase/GitHub/Vercel setup -> `10-setup-and-deployment.md`
   - Testing & failure diagnosis -> `11-testing-and-troubleshooting.md`
2. Do **not** read unrelated blueprint files unless cross-cutting changes require them.

## Step 3: Identify Relevant Files Economically
1. **Do NOT read every source file in the repository for routine tasks.**
2. Use `docs/system-blueprint/09-routes-and-components.md` plus targeted searches (`rg -n`) to find the exact route, component, hook, service, validation, or migration file(s) involved.
3. Read **only** the specific source files (and line ranges) needed to understand the touchpoints, types, and contracts safely.

## Step 4: Implement Changes Modularly and Safely
1. Keep responsibilities separated:
   - Route pages (`src/app/**`) stay thin.
   - UI components (`src/components/**`) render state and call hooks/actions.
   - Database/Storage queries live in `src/services/**`.
   - Subscriptions & client state live in `src/hooks/**`.
   - Validation schemas live in `src/lib/validations/**`.
2. Any database or storage policy change MUST go into a new timestamped SQL migration in `supabase/migrations/` and maintain RLS enforcement.
3. Never introduce unapproved packages or extra backend services without documenting the justification first.
4. Preserve all security invariants (membership checks via RLS, no email exposure in public profiles, 15 MB / MIME enforcement, no service-role keys in client code).

## Step 5: Test Affected Functionality
1. Run static checks (`npm run typecheck`, `npm run lint`, `npm run build` where applicable).
2. Run relevant automated unit/integration/E2E tests (`npm test` / Playwright specs for affected flows).
3. Perform regression verification on closely related flows (e.g., if modifying `messages`, verify realtime delivery, replies, reactions, and RLS isolation).
4. Never claim a test passed unless you ran it after your final edit and observed passing output.

## Step 6: Update System Blueprint Documentation
1. If your change modified routes, components, database columns, RLS policies, storage paths, theme tokens, dependencies, or troubleshooting steps, update the corresponding `docs/system-blueprint/*.md` file(s) immediately.
2. If you made a significant architectural choice, add an ADR under `docs/changes/decisions/`.

## Step 7: Record Changes
1. Append an entry to `docs/changes/CHANGELOG.md` describing what changed, which migrations/files were added, and how it was verified.
2. Update `docs/changes/CURRENT_STATUS.md` accurately (completed items, pending items, next recommended action). Never record unimplemented work as done.
3. Update `docs/changes/KNOWN_ISSUES.md` if you discovered or resolved any bug/limitation.

## Step 8: Report Results Clearly
Present a concise summary tailored for a beginner developer:
- **What was changed** (files and plain-English explanation of why).
- **What was tested** (exact checks run and observed outcomes).
- **Manual steps required** (if any Supabase/Google/Vercel dashboard actions are needed, give numbered click-by-click instructions).
- **Remaining issues or next steps** (honestly note anything deferred or unverified).
