# Phase 05 — Real-Time Messaging, Replies and Emoji Reactions

**Dependencies**: Requires **Phase 04** to be complete. Must pass before starting **Phase 06**.

## Copy-Pasteable Prompt

```markdown
# Execute Tsika Phase 05: Real-Time Messaging, Replies and Emoji Reactions

## 1. Phase Title & Objective
**Phase 05 — Real-Time Messaging, Replies and Emoji Reactions**
Objective: Implement `public.messages` and `public.message_reactions` via SQL migrations, keyset pagination for older messages, Supabase Realtime live delivery, direct message replies with parent quote previews, and persistent emoji reaction toggles.

**Dependencies**: Phase 04 must be complete. Phase 06 depends on this phase.

## 2. Context from the Overall Project
Users can already authenticate, manage `@username` profiles, and open 1:1 or group conversations. Now they need the core messaging experience: instant send/receive across browser sessions, sender identification in groups, timestamps, loading older messages on demand, replying to specific messages, and toggling emoji reactions.

## 3. Relevant Blueprint Documents to Consult
1. `GEMINI.md` and `.agents/skills/messaging-project-guide/SKILL.md`
2. `docs/system-blueprint/README.md` & `docs/changes/CURRENT_STATUS.md`
3. `docs/system-blueprint/03-database-schema.md` (`messages`, `message_reactions`, indexes, triggers)
4. `docs/system-blueprint/04-security-and-rls.md` (`messages` & `message_reactions` RLS)
5. `docs/system-blueprint/06-messaging-and-realtime.md` (Sections 3–6)
6. `docs/system-blueprint/09-routes-and-components.md`

## 4. Specific Tasks to Accomplish
1. Create SQL migration `supabase/migrations/<timestamp>_messages_and_reactions.sql`:
   - `public.messages` table (`id`, `conversation_id`, `sender_id`, `reply_to_message_id`, `content`, `message_type`, `media_path`, `media_mime_type`, `media_size_bytes`, `created_at`, `updated_at`, `deleted_at`) with content/media integrity constraint (`nullif(trim(content), '') IS NOT NULL OR media_path IS NOT NULL`) and `media_size_bytes <= 15728640`.
   - `messages_conv_created_idx` on `(conversation_id, created_at DESC, id DESC)`.
   - `public.message_reactions` table (`id`, `message_id`, `user_id`, `emoji`, `created_at`) with `UNIQUE (message_id, user_id, emoji)`.
   - `ALTER TABLE public.message_reactions REPLICA IDENTITY FULL;`.
   - Triggers: `validate_message_reply_same_conversation()`, `bump_conversation_last_message_at()`, `protect_immutable_columns()` on `messages` (`conversation_id`, `sender_id` immutable), and `set_updated_at()`.
   - RLS policies for `messages` and `message_reactions`.
   - Add `messages` and `message_reactions` to `supabase_realtime` publication.
2. Create `src/lib/validations/message.schema.ts` and update `src/types/chat.ts`, `src/types/database.ts`.
3. Create `src/services/message.service.ts`:
   - `fetchMessagesPage(conversationId, cursor?, limit = 30)` (hydrates sender profile, parent reply snippet, and reactions).
   - `sendMessage(payload)`
   - `softDeleteMessage(messageId)`
   - `toggleReaction(messageId, emoji)`
4. Create `src/hooks/useRealtimeMessages.ts` managing optimistic message sends, deduplication by message `id`, keyset pagination ("Load older messages"), Realtime `INSERT`/`UPDATE` on `messages`, Realtime `INSERT`/`DELETE` on `message_reactions`, and visibility/reconnect catch-up sync.
5. Build modular UI components:
   - `MessageList.tsx` (preserves scroll position when prepending older messages; auto-scrolls on new bottom messages; displays timestamps & sender labels in groups).
   - `MessageBubble.tsx` (sender avatar/handle, quoted reply snippet that scrolls to parent or shows safe fallback if deleted, soft-delete option for own messages).
   - `ReactionBar.tsx` & `ReactionPicker.tsx` (grouped counts, reactor `@username` tooltips, toggle highlight).
   - `MessageComposer.tsx` (active reply banner with cancel button, text input, Enter-to-send / Shift+Enter newline).

## 5. Technical Implementation Instructions
- Keep `MessageBubble` clean and well-factored; extract `ReactionBar`, `ReplyPreview`, and `MessageComposer` rather than creating one massive chat component.
- Deduplicate optimistic messages cleanly so a sender never sees their own message twice when Realtime echoes the `INSERT`.
- When `conversations.last_message_at` updates, verify `useConversationsInbox` reorders the sidebar automatically.

## 6. Database Modifications
- New SQL migration in `supabase/migrations/` for `messages`, `message_reactions`, indexes, triggers, `REPLICA IDENTITY FULL`, RLS policies, and Realtime publication.

## 7. Security Considerations
- `messages` `INSERT` RLS must enforce `auth.uid() = sender_id AND is_conversation_member(conversation_id, auth.uid())`.
- `validate_message_reply_same_conversation()` must reject replying to a message ID from a different conversation.
- `message_reactions` `INSERT`/`DELETE` must enforce `auth.uid() = user_id` AND membership in the message's conversation.
- `UNIQUE (message_id, user_id, emoji)` must enforce one reaction per emoji per user per message at DB level.

## 8. Files & Components Expected to Be Created or Modified
- `supabase/migrations/<timestamp>_messages_and_reactions.sql`
- `src/lib/validations/message.schema.ts`, `src/types/chat.ts`, `src/types/database.ts`
- `src/services/message.service.ts`
- `src/hooks/useRealtimeMessages.ts`
- `src/components/chat/MessageList.tsx`, `MessageBubble.tsx`, `ReplyPreview.tsx`, `ReactionBar.tsx`, `ReactionPicker.tsx`, `MessageComposer.tsx`
- `src/app/(protected)/chat/[conversationId]/page.tsx`

## 9. Testing & Verification Requirements
- Run `npm run typecheck`, `npm run lint`, `npm run build`.
- Verify with two logged-in browser sessions (e.g., normal + incognito):
  1. Sending a text message appears in the other browser in real time without refreshing.
  2. Loading a conversation with > 30 messages paginates via "Load older messages" smoothly.
  3. Replying displays the original message preview; DB rejects cross-conversation `reply_to_message_id`.
  4. Toggling emoji reactions updates live for both users and persists across page refreshes; duplicate identical reaction insert fails.
  5. Group messages clearly identify each sender.

## 10. Acceptance Criteria
- [ ] Real-time text messaging, keyset pagination, replies, and emoji reactions all work reliably and persist in PostgreSQL.
- [ ] Non-members cannot read/insert messages or reactions via Supabase API.
- [ ] No duplicate messages appear for sender when Realtime fires.

## 11. Documentation Updates Required
- Update `docs/changes/CHANGELOG.md` and `docs/changes/CURRENT_STATUS.md`.
- Update `03`, `06`, or `09` in `docs/system-blueprint/` if any payload or component contract changed.

## 12. What Must NOT Be Changed or Built
- Do NOT implement photo/video file uploads (`conversation-media` bucket) yet (Phase 06).
- Do NOT implement per-conversation accent themes yet (Phase 07).
- Do NOT break Phase 03/04 auth, username search, or group management.

## 13. Completion Report Format
Report:
1. Summary of messaging, pagination, reply, and reaction features built.
2. Migration and files created/modified.
3. Static checks and two-browser live test results.
4. Any manual steps required (`npx supabase db push`).
5. Documentation updates and Phase 06 readiness.
```
