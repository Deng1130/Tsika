# ADR 0002 — Per-User Conversation Accent Themes

- **Status**: Accepted
- **Date**: 2026-12-07
- **Phase**: Phase 01

## Context
Users must be able to customize each individual conversation with one of at least 5–6 accent themes (Blue, Purple, Pink, Green, Orange, Red) and persist the choice across refreshes and logins. For group conversations, a decision is required on whether the theme is shared across all group members or stored per user.

## Decision
Store conversation accent themes **per user per conversation** in `public.conversation_preferences` (`PRIMARY KEY (conversation_id, user_id)`).

## Alternatives Considered
- **Shared conversation-level column on `conversations.theme`**: Simpler schema, but one group member changing the theme to Pink or Red unexpectedly changes every other member's screen and could conflict with accessibility preferences.

## Consequences
- Each user enjoys full personal customization for both 1:1 and group chats without affecting others.
- Slightly more straightforward RLS (`auth.uid() = user_id AND is_conversation_member(conversation_id, auth.uid())`) without needing admin permissions just to pick a personal chat color.
