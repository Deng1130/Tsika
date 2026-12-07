# Phase 04 — Conversation Management and Database Foundation

**Dependencies**: Requires **Phase 03** to be complete. Must pass before starting **Phase 05**.

## Copy-Pasteable Prompt

```markdown
# Execute Tsika Phase 04: Conversation Management and Database Foundation

## 1. Phase Title & Objective
**Phase 04 — Conversation Management and Database Foundation**
Objective: Build the normalized conversation database foundation (`conversations` and `conversation_members`), security-definer RLS helpers, atomic RPCs for private 1:1 and group chats, group administration permissions, the responsive conversation sidebar, and `/chat/[conversationId]` navigation shell.

**Dependencies**: Phase 03 must be complete. Phase 05 depends on this phase.

## 2. Context from the Overall Project
Users are already authenticated with unique `@username`s. Now they need to find users by `@username`, open or resume a private 1:1 conversation without creating duplicates, create named group conversations with optional avatars and participants, manage group members/admins, and navigate conversations smoothly on both desktop and mobile.

## 3. Relevant Blueprint Documents to Consult
1. `GEMINI.md` and `.agents/skills/messaging-project-guide/SKILL.md`
2. `docs/system-blueprint/README.md` & `docs/changes/CURRENT_STATUS.md`
3. `docs/system-blueprint/03-database-schema.md` (`conversations`, `conversation_members`, RPCs, triggers)
4. `docs/system-blueprint/04-security-and-rls.md` (`is_conversation_member/admin/owner`, column immutability)
5. `docs/system-blueprint/06-messaging-and-realtime.md` (Sections 1 & 2: 1:1 & Group flows)
6. `docs/system-blueprint/08-ui-design-system.md` & `09-routes-and-components.md`

## 4. Specific Tasks to Accomplish
1. Create SQL migration `supabase/migrations/<timestamp>_conversations_and_members.sql`:
   - `public.conversations` (`id`, `type`, `name`, `avatar_url`, `direct_pair_key` unique partial index, `created_by`, `last_message_at`, timestamps).
   - `public.conversation_members` (`(conversation_id, user_id)` PK, `role` in `('owner','admin','member')`, `joined_at`, `last_read_at`).
   - `SECURITY DEFINER` helpers (`is_conversation_member`, `is_conversation_admin`, `is_conversation_owner` with `SET search_path = public`).
   - `protect_immutable_columns()` trigger on `conversations` and `conversation_members`.
   - Atomic RPCs: `create_private_conversation(target_user_id)`, `create_group_conversation(group_name, member_ids)`, `mark_conversation_read(p_conversation_id)`, `update_member_role(p_conversation_id, p_target_user_id, p_new_role)`.
   - Group avatar storage RLS policy on `avatars/group-{conversation_id}/...` for admins.
   - Enable RLS and create full `SELECT`/`INSERT`/`UPDATE`/`DELETE` policies per `04-security-and-rls.md`.
   - Add `conversations` and `conversation_members` to `supabase_realtime` publication.
2. Create validations (`src/lib/validations/conversation.schema.ts`), types (`src/types/chat.ts`), and `src/services/conversation.service.ts`.
3. Build responsive chat shell & conversation UI:
   - `src/app/(protected)/chat/layout.tsx` & `ChatLayoutShell.tsx` (Desktop 2-pane sidebar + content; Mobile list at `/chat` vs thread at `/chat/[conversationId]` with Back button).
   - `ConversationSidebar.tsx` + `useConversationsInbox.ts`.
   - `NewChatDialog.tsx` (search `@username` -> start/resume 1:1 chat).
   - `NewGroupDialog.tsx` (group name, optional avatar upload, multi-user `@username` selector).
   - `src/app/(protected)/chat/[conversationId]/page.tsx` + `ChatHeader.tsx` + `GroupParticipantsPanel.tsx` (view members, add members, promote/demote admin, remove lower-ranked members, edit group name/avatar, leave/delete group).

## 5. Technical Implementation Instructions
- Ensure `create_private_conversation` uses `direct_pair_key = LEAST(a, b) || ':' || GREATEST(a, b)` with conflict handling so two simultaneous requests return the same conversation ID.
- Never allow adding members to a `private` conversation.
- Ensure sole group `owner` cannot leave without transferring ownership or deleting the group.

## 6. Database Modifications
- New SQL migration in `supabase/migrations/` for `conversations`, `conversation_members`, RLS helpers, triggers, RPCs, and Realtime publication.

## 7. Security Considerations
- Prevent `42P17` RLS infinite recursion by strictly using `SECURITY DEFINER` helper functions inside policies.
- Prevent non-members from reading any conversation metadata or member list.
- Prevent `member` or `admin` from elevating themselves to `owner` via direct table `UPDATE` (enforced by `protect_immutable_columns()` trigger + `update_member_role` RPC).

## 8. Files & Components Expected to Be Created or Modified
- `supabase/migrations/<timestamp>_conversations_and_members.sql`
- `src/lib/validations/conversation.schema.ts`, `src/types/chat.ts`, `src/types/database.ts`
- `src/services/conversation.service.ts`
- `src/hooks/useConversationsInbox.ts`
- `src/app/(protected)/chat/layout.tsx`, `src/app/(protected)/chat/[conversationId]/page.tsx`
- `src/components/chat/ChatLayoutShell.tsx`, `ConversationSidebar.tsx`, `NewChatDialog.tsx`, `NewGroupDialog.tsx`, `ChatHeader.tsx`
- `src/components/settings/ConversationSettingsSheet.tsx`, `GroupParticipantsPanel.tsx`

## 9. Testing & Verification Requirements
- Run `npm run typecheck`, `npm run lint`, `npm run build`.
- Verify:
  1. Creating a 1:1 chat with User B twice opens the existing `conversationId` instead of creating a duplicate.
  2. Creating a group sets creator as `owner` and participants as `member`.
  3. Non-admin member cannot add/remove members or rename group (blocked in DB RLS, not just UI).
  4. User C (not a member) visiting `/chat/[conversationId]` cannot load conversation metadata.
  5. Desktop 2-pane vs. Mobile list/thread Back navigation works cleanly.

## 10. Acceptance Criteria
- [ ] `conversations` and `conversation_members` migration pushed cleanly with RLS verified.
- [ ] 1:1 deduplication and Group CRUD + role permissions work end-to-end.
- [ ] Responsive sidebar and `/chat/[conversationId]` navigation work on desktop and mobile.

## 11. Documentation Updates Required
- Update `docs/changes/CHANGELOG.md` and `docs/changes/CURRENT_STATUS.md`.
- Sync `03-database-schema.md`, `04-security-and-rls.md`, and `09-routes-and-components.md` if any SQL/component names evolved.

## 12. What Must NOT Be Changed or Built
- Do NOT implement `messages`, `message_reactions`, photo/video uploads, or conversation accent themes yet (Phases 05–07).
- Do NOT break Phase 03 auth/onboarding flows.

## 13. Completion Report Format
Report:
1. Summary of conversation database & UI built.
2. Migrations and files created/modified.
3. Static checks and multi-user verification results.
4. Any manual steps required (`npx supabase db push`).
5. Documentation updates and Phase 05 readiness.
```
