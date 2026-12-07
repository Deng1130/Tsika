# Phase 07 — Conversation Themes, Light/Dark Mode and UI Refinement

**Dependencies**: Requires **Phase 06** to be complete. Must pass before starting **Phase 08**.

## Copy-Pasteable Prompt

```markdown
# Execute Tsika Phase 07: Conversation Themes, Light/Dark Mode and UI Refinement

## 1. Phase Title & Objective
**Phase 07 — Conversation Themes, Light/Dark Mode and UI Refinement**
Objective: Implement persistent per-conversation accent themes (6 distinct palettes: Blue, Purple, Pink, Green, Orange, Red) via `conversation_preferences`, refine Light and Dark mode contrast across every screen and theme, and polish Tsika's original responsive UI for desktop, laptop, tablet, and mobile viewports.

**Dependencies**: Phase 06 must be complete. Phase 08 depends on this phase.

## 2. Context from the Overall Project
All core messaging, group management, replies, reactions, and 15 MB media features are working. Now Tsika needs its signature personalization and visual polish: per-user per-conversation accent themes that persist across refreshes/logins, seamless Light/Dark mode contrast with zero unreadable text, and an effortless responsive layout across all screen sizes.

## 3. Relevant Blueprint Documents to Consult
1. `GEMINI.md` and `.agents/skills/messaging-project-guide/SKILL.md`
2. `docs/system-blueprint/README.md` & `docs/changes/CURRENT_STATUS.md`
3. `docs/system-blueprint/03-database-schema.md` (`conversation_preferences`)
4. `docs/system-blueprint/04-security-and-rls.md` (`conversation_preferences` RLS)
5. `docs/system-blueprint/08-ui-design-system.md` (6 themes, WCAG AA contrast tokens, responsive layout)
6. `docs/system-blueprint/09-routes-and-components.md`

## 4. Specific Tasks to Accomplish
1. Create SQL migration `supabase/migrations/<timestamp>_conversation_preferences.sql`:
   - `public.conversation_preferences` (`(conversation_id, user_id)` PK, `theme` CHECK `IN ('blue','purple','pink','green','orange','red')` DEFAULT `'blue'`, `updated_at`).
   - `set_updated_at()` trigger and RLS policies (`SELECT`/`INSERT`/`UPDATE` where `auth.uid() = user_id AND is_conversation_member(conversation_id, auth.uid())`).
2. Create `src/lib/themes.ts` defining all 6 accent themes (`blue`, `purple`, `pink`, `green`, `orange`, `red`) with Light and Dark mode CSS variables verified for WCAG AA contrast (`>= 4.5:1`), plus `src/hooks/useConversationTheme.ts`.
3. Update `src/services/conversation.service.ts` to load per-conversation themes and `upsertConversationTheme(conversationId, theme)`.
4. Build `src/components/settings/ThemePicker.tsx` and wire it into `ConversationSettingsSheet.tsx`:
   - Shows the 6 color swatches with accessible labels and active check state.
   - Optimistically updates the active conversation UI (`--chat-bubble-own`, `--chat-accent`, `--chat-ring`, header accent, active sidebar item) immediately and persists to PostgreSQL.
5. Conduct a full Light/Dark mode & responsive UI refinement pass across ALL pages (`/login`, `/signup`, `/forgot-password`, `/reset-password`, `/onboarding/username`, `/chat`, `/chat/[conversationId]`):
   - Fix any hardcoded colors, low-contrast muted badges, overflowing long usernames/URLs, or mobile virtual keyboard / `h-dvh` viewport glitches.
   - Ensure Tsika's branding remains completely original (not copying Facebook Messenger).

## 5. Technical Implementation Instructions
- Group conversation themes MUST remain **per-user** (`(conversation_id, user_id)`), so changing a theme in a group does not alter other participants' UI.
- Apply theme CSS variables cleanly on the conversation container (e.g., `style={themeVars}` or `data-chat-theme={theme}`) so switching between chats with different themes updates instantly with no visual glitch.
- Verify every one of the 6 themes in BOTH Light Mode and Dark Mode.

## 6. Database Modifications
- New SQL migration in `supabase/migrations/` creating `public.conversation_preferences`, trigger, and RLS policies.

## 7. Security Considerations
- Users can only read/write `conversation_preferences` for `auth.uid() = user_id` AND conversations they actually belong to (`is_conversation_member`).

## 8. Files & Components Expected to Be Created or Modified
- `supabase/migrations/<timestamp>_conversation_preferences.sql`
- `src/lib/themes.ts`, `src/types/chat.ts`, `src/types/database.ts`
- `src/services/conversation.service.ts`
- `src/hooks/useConversationTheme.ts`
- `src/components/settings/ThemePicker.tsx`, `ConversationSettingsSheet.tsx`
- `src/components/chat/ChatLayoutShell.tsx`, `ConversationSidebar.tsx`, `ChatHeader.tsx`, `MessageBubble.tsx`, `MessageComposer.tsx`
- `src/app/globals.css`

## 9. Testing & Verification Requirements
- Run `npm run typecheck`, `npm run lint`, `npm run build`.
- Verify:
  1. Selecting different themes across two different conversations (e.g., Chat 1 = Purple, Chat 2 = Green) persists after hard refresh and re-login.
  2. In a group chat, User A changing theme to Pink leaves User B's theme unchanged.
  3. Switching Light <-> Dark mode updates all pages cleanly, persists across refresh, and maintains crisp text contrast across all 6 accent themes.
  4. Test desktop (`1280x800`), tablet (`768x1024`), and mobile (`390x844`) viewports with zero horizontal overflow.

## 10. Acceptance Criteria
- [ ] All 6 conversation themes save to `conversation_preferences` and render cleanly in both Light and Dark mode.
- [ ] Light/Dark toggle persists across refreshes and has zero unreadable text.
- [ ] Responsive layout works smoothly on desktop, tablet, and mobile.

## 11. Documentation Updates Required
- Update `docs/changes/CHANGELOG.md` and `docs/changes/CURRENT_STATUS.md`.
- Update `08-ui-design-system.md` if any theme color hex values or layout breakpoints were adjusted.

## 12. What Must NOT Be Changed or Built
- Do NOT break any Phase 03–06 functionality (Auth, 1:1/Group chats, Realtime, Replies, Reactions, 15 MB Media).
- Do NOT introduce Messenger branding or assets.

## 13. Completion Report Format
Report:
1. Summary of theme system and UI/responsive refinements.
2. Migration and files created/modified.
3. Static checks, 6-theme x Light/Dark contrast check, and responsive viewport results.
4. Documentation updates and Phase 08 readiness.
```
