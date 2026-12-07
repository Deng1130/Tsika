# 06 — Messaging, Replies, Reactions & Realtime Flow

## 1. Private 1-on-1 Conversation Flow

Tsika guarantees **at most one** private conversation between any two users (`A` and `B`) using a deterministic `direct_pair_key`:

1. User searches for another person by `@username` using `search_users_by_username(query)`.
2. User clicks the person to open or start a chat.
3. Client calls `supabase.rpc('create_private_conversation', { target_user_id })`.
4. Inside PostgreSQL (`SECURITY DEFINER`):
   - Rejects if `target_user_id = auth.uid()` or if target user has `username IS NULL`.
   - Computes `pair_key := LEAST(auth.uid(), target_user_id)::text || ':' || GREATEST(auth.uid(), target_user_id)::text`.
   - Uses `INSERT INTO conversations (type, direct_pair_key, created_by) VALUES ('private', pair_key, auth.uid()) ON CONFLICT (direct_pair_key) DO NOTHING` (or `SELECT` + `INSERT ... ON CONFLICT`) so concurrent clicks never create duplicates.
   - Ensures both users exist in `conversation_members` with `role = 'member'`.
   - Returns the `conversation_id`.
5. Browser navigates to `/chat/[conversationId]`.

---

## 2. Group Conversation Flow & Administration

### Creating a Group
1. User clicks **New Group**, sets a required group name (`1–80` characters), optionally selects a group avatar, and picks 1 or more users via `@username` search.
2. Client calls `supabase.rpc('create_group_conversation', { group_name, member_ids })`.
3. PostgreSQL creates the `conversations` row (`type = 'group'`, `direct_pair_key = NULL`, `created_by = auth.uid()`), inserts the creator into `conversation_members` with `role = 'owner'`, and inserts selected users with `role = 'member'`.
4. If a group avatar was selected, it is uploaded to `avatars/group-{conversationId}/avatar.{ext}` and `conversations.avatar_url` is updated.

### Group Roles & Permissions Matrix

| Action | `owner` | `admin` | `member` |
| :--- | :---: | :---: | :---: |
| Send messages, reply, react, upload media | Yes | Yes | Yes |
| View participant list | Yes | Yes | Yes |
| Edit group name & group picture | Yes | Yes | No |
| Add new members (`@username` search) | Yes | Yes | No |
| Remove `member` participants | Yes | Yes | No |
| Remove `admin` participants | Yes | No | No |
| Promote `member` -> `admin` / Demote `admin` -> `member` | Yes | No | No |
| Transfer ownership to another member | Yes | No | No |
| Leave group | Only after transferring ownership (or if sole remaining member, deletes group) | Yes | Yes |
| Delete entire group | Yes | No | No |

> [!NOTE]
> Every message bubble in a group conversation displays the sender's `@username` (or `display_name` + `@username` tooltip) and avatar above grouped consecutive messages from the same sender, so participants always know who is speaking.

---

## 3. Message Sending & Keyset Pagination

### Sending a Text Message
1. User types in the composer (1–5000 chars) and presses `Enter` (or clicks Send).
2. Client validates with Zod (`messageSchema`), generates a client temporary ID for optimistic UI (marked as "Sending..."), and calls `insertMessage(...)`.
3. PostgreSQL RLS checks `auth.uid() = sender_id AND is_conversation_member(conversation_id, auth.uid())`.
4. Trigger `bump_conversation_last_message_at()` updates `conversations.last_message_at`.
5. Realtime delivers the committed `INSERT` event; client replaces/reconciles the optimistic row using the database record `id` (deduplicating if the insert response already arrived).

### Keyset Pagination (Loading Older Messages)
Loading an entire chat history at once slows down large conversations. Tsika loads **30 messages per page**:
- **Initial Load**: `ORDER BY created_at DESC, id DESC LIMIT 30`, then reversed in memory so oldest is at top and newest at bottom.
- **Load Older ("Scroll to top" / "Load older messages" button)**: Pass the oldest loaded message's `(created_at, id)` cursor:
  ```sql
  WHERE conversation_id = $1
    AND (created_at, id) < ($cursor_created_at, $cursor_id)
  ORDER BY created_at DESC, id DESC
  LIMIT 30
  ```
- Backed by `messages_conv_created_idx (conversation_id, created_at DESC, id DESC)` for constant-time performance.
- Scroll position is preserved when prepending older messages so the viewport does not jump.

---

## 4. Direct Replies (`reply_to_message_id`)

1. Clicking **Reply** on any message sets `replyingTo` state in the active chat composer, showing a dismissible quote banner above the input box.
2. Sending sets `reply_to_message_id = replyingTo.id`.
3. Database trigger `validate_message_reply_same_conversation()` guarantees `reply_to_message_id` belongs to the **same** `conversation_id` (blocking cross-conversation reference spoofing).
4. **Display Behavior**:
   - Message query joins/hydrates the referenced parent message (`id, sender_id, content, message_type, deleted_at`, plus sender `username`/`display_name`).
   - If the replied-to message is an image/video with no caption, the quote preview renders `"Photo"` or `"Video"` with a small icon.
   - If the parent message was soft-deleted (`deleted_at IS NOT NULL`), the quote renders *"Original message deleted"*.
   - Clicking the quoted preview smoothly scrolls/highlights the original message if loaded in the current message window.

---

## 5. Emoji Reactions (`message_reactions`)

1. Each message exposes a quick reaction bar (e.g., `👍 ❤️ 😂 😮 😢 🙏`) plus an extended curated emoji popover.
2. **Database Uniqueness**: `UNIQUE (message_id, user_id, emoji)` ensures a user cannot add the same emoji twice to the same message, while still allowing a user to add *different* emojis (e.g., both `👍` and `❤️`) to the same message.
3. **Toggle Behavior**:
   - If the current user already reacted with emoji `E` on message `M` -> `DELETE` that row (`message_id = M AND user_id = auth.uid() AND emoji = E`).
   - Otherwise -> `INSERT INTO message_reactions (message_id, user_id, emoji)`.
4. **UI Aggregation**:
   - Reactions are grouped by `emoji`: shows `emoji`, total `count`, highlighted state if `userHasReacted`, and a hover/tap tooltip listing the `@username`s of reactors.

---

## 6. Supabase Realtime Flow

```mermaid
sequenceDiagram
    actor Alice
    actor Bob
    participant SupaDB as PostgreSQL
    participant SupaRT as Supabase Realtime

    Bob->>SupaRT: Subscribe channel "conv:{id}" (messages + message_reactions)
    Alice->>SupaDB: INSERT INTO messages (content, reply_to_message_id)
    SupaDB->>SupaRT: WAL CDC event (INSERT on messages)
    SupaRT-->>Bob: WebSocket payload -> append message & hydrate sender/reply
    Bob->>SupaDB: INSERT INTO message_reactions (emoji: "❤️")
    SupaDB->>SupaRT: WAL CDC event (INSERT on message_reactions)
    SupaRT-->>Alice: WebSocket payload -> increment ❤️ reaction pill
    Bob->>SupaDB: DELETE FROM message_reactions (id / message_id+emoji)
    SupaDB->>SupaRT: WAL CDC event (REPLICA IDENTITY FULL includes old row)
    SupaRT-->>Alice: WebSocket payload -> decrement/remove ❤️ reaction pill
```

### Realtime Design Rules
- **Publication**: `ALTER PUBLICATION supabase_realtime ADD TABLE public.messages, public.message_reactions, public.conversations, public.conversation_members;`
- **Replica Identity**: `ALTER TABLE public.message_reactions REPLICA IDENTITY FULL;` so `DELETE` events always contain `message_id`, `user_id`, and `emoji` in `payload.old`.
- **Two Channel Scopes**:
  1. **Active Conversation Channel (`conv:${conversationId}`)**: Listens for `messages` (`INSERT`, `UPDATE`, filtered by `conversation_id=eq.${conversationId}`) and `message_reactions` (`INSERT`, `DELETE`, matched against loaded `message_id`s in the active chat).
  2. **Sidebar Inbox Channel (`inbox:${userId}`)**: Listens for `conversations` (`UPDATE` on `last_message_at` / `name`) and `conversation_members` (`INSERT` / `DELETE` for `user_id=eq.${userId}`) to reorder chats, show new groups, and update unread indicators in real time.
- **Reconnection Safety**: On `CHANNEL_ERROR` or browser `visibilitychange` back to visible, `useRealtimeMessages` triggers a lightweight catch-up fetch for messages newer than the latest local timestamp so no messages are missed after brief mobile sleep.
