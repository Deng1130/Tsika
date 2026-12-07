# 03 — Database Schema & Relationships

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 via trigger"
    PROFILES ||--o{ CONVERSATIONS : "created_by"
    PROFILES ||--o{ CONVERSATION_MEMBERS : "joins"
    CONVERSATIONS ||--o{ CONVERSATION_MEMBERS : "has members"
    CONVERSATIONS ||--o{ MESSAGES : "contains"
    PROFILES ||--o{ MESSAGES : "sends"
    MESSAGES ||--o{ MESSAGES : "reply_to_message_id"
    MESSAGES ||--o{ MESSAGE_REACTIONS : "receives"
    PROFILES ||--o{ MESSAGE_REACTIONS : "reacts"
    CONVERSATIONS ||--o{ CONVERSATION_PREFERENCES : "themed for"
    PROFILES ||--o{ CONVERSATION_PREFERENCES : "customizes"

    PROFILES {
        uuid id PK
        text username UK "nullable until onboarded"
        text display_name
        text avatar_url
        timestamptz created_at
        timestamptz updated_at
    }

    CONVERSATIONS {
        uuid id PK
        text type "private | group"
        text name
        text avatar_url
        text direct_pair_key UK
        uuid created_by FK
        timestamptz last_message_at
        timestamptz created_at
        timestamptz updated_at
    }

    CONVERSATION_MEMBERS {
        uuid conversation_id PK,FK
        uuid user_id PK,FK
        text role "owner | admin | member"
        timestamptz joined_at
        timestamptz last_read_at
    }

    MESSAGES {
        uuid id PK
        uuid conversation_id FK
        uuid sender_id FK
        uuid reply_to_message_id FK
        text content
        text message_type "text | image | video | system"
        text media_path
        text media_mime_type
        bigint media_size_bytes
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    MESSAGE_REACTIONS {
        uuid id PK
        uuid message_id FK
        uuid user_id FK
        text emoji
        timestamptz created_at
    }

    CONVERSATION_PREFERENCES {
        uuid conversation_id PK,FK
        uuid user_id PK,FK
        text theme "blue|purple|pink|green|orange|red"
        timestamptz updated_at
    }
```

## 2. Table Specifications

### A. `public.profiles`
- **Primary Key**: `id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE`
- **Columns**:
  - `username text` — `CHECK (username IS NULL OR username ~ '^[a-zA-Z0-9_]{3,24}$')`
  - `display_name text` — nullable/optional friendly display name (max 50 chars via CHECK)
  - `avatar_url text` — nullable Storage URL/path in `avatars` bucket
  - `created_at timestamptz NOT NULL DEFAULT now()`
  - `updated_at timestamptz NOT NULL DEFAULT now()`
- **Unique Constraint / Index**:
  - `CREATE UNIQUE INDEX profiles_username_lower_uidx ON public.profiles (lower(username)) WHERE username IS NOT NULL;`
  - Guarantees **case-insensitive uniqueness** (`@Alex` and `@alex` collide) while permitting `NULL` temporarily for newly signed-up Google OAuth users before `/onboarding/username`.
- **Privacy Rule**: **No `email` column exists in `public.profiles`.**

### B. `public.conversations`
- **Primary Key**: `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- **Columns**:
  - `type text NOT NULL CHECK (type IN ('private', 'group'))`
  - `name text` — `NULL` for `private`, required (`char_length(trim(name)) BETWEEN 1 AND 80`) for `group`
  - `avatar_url text` — group picture path/URL (`NULL` for `private`)
  - `direct_pair_key text` — for `private` chats, deterministic `'least_uuid:greatest_uuid'` string; `NULL` for `group`
  - `created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL`
  - `last_message_at timestamptz NOT NULL DEFAULT now()`
  - `created_at timestamptz NOT NULL DEFAULT now()`
  - `updated_at timestamptz NOT NULL DEFAULT now()`
- **Unique & Performance Indexes**:
  - `CREATE UNIQUE INDEX conversations_direct_pair_key_uidx ON public.conversations (direct_pair_key) WHERE direct_pair_key IS NOT NULL;` — **Prevents duplicate 1-on-1 conversations even under concurrent clicks.**
  - `CREATE INDEX conversations_last_message_at_idx ON public.conversations (last_message_at DESC);`

### C. `public.conversation_members`
- **Composite Primary Key**: `PRIMARY KEY (conversation_id, user_id)`
- **Foreign Keys**:
  - `conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE`
  - `user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE`
- **Columns**:
  - `role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member'))`
  - `joined_at timestamptz NOT NULL DEFAULT now()`
  - `last_read_at timestamptz NOT NULL DEFAULT now()`
- **Indexes**:
  - `CREATE INDEX conversation_members_user_idx ON public.conversation_members (user_id, conversation_id);`

### D. `public.messages`
- **Primary Key**: `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- **Foreign Keys**:
  - `conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE`
  - `sender_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL` (preserves message history if an account is deleted)
  - `reply_to_message_id uuid REFERENCES public.messages(id) ON DELETE SET NULL`
- **Columns**:
  - `content text` — nullable when sending media-only message; `CHECK (content IS NULL OR char_length(content) <= 5000)`
  - `message_type text NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'video', 'system'))`
  - `media_path text` — private storage path `{conversation_id}/{sender_id}/{uuid}.{ext}`
  - `media_mime_type text`
  - `media_size_bytes bigint CHECK (media_size_bytes IS NULL OR (media_size_bytes > 0 AND media_size_bytes <= 15728640))` (enforces 15 MiB = 15,728,640 bytes at DB level)
  - `created_at timestamptz NOT NULL DEFAULT now()`
  - `updated_at timestamptz NOT NULL DEFAULT now()`
  - `deleted_at timestamptz`
- **Integrity Constraint**:
  - `CHECK (nullif(trim(content), '') IS NOT NULL OR media_path IS NOT NULL)` (rejects empty/whitespace-only messages unless media is attached; soft deletes keep `deleted_at` timestamp rather than clearing text)
- **Indexes (Pagination)**:
  - `CREATE INDEX messages_conv_created_idx ON public.messages (conversation_id, created_at DESC, id DESC);`
  - Enables fast keyset pagination without `OFFSET` slowdown.

### E. `public.message_reactions`
- **Primary Key**: `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- **Foreign Keys**:
  - `message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE`
  - `user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE`
- **Columns**:
  - `emoji text NOT NULL CHECK (char_length(emoji) BETWEEN 1 AND 16)`
  - `created_at timestamptz NOT NULL DEFAULT now()`
- **Unique Constraint**:
  - `CONSTRAINT message_reactions_unique UNIQUE (message_id, user_id, emoji)` — prevents reacting twice with the same emoji on the same message.
- **Indexes & Realtime**:
  - `CREATE INDEX message_reactions_msg_idx ON public.message_reactions (message_id);`
  - `ALTER TABLE public.message_reactions REPLICA IDENTITY FULL;` — ensures Realtime `DELETE` events include `message_id` and `emoji` so clients remove reactions immediately.

### F. `public.conversation_preferences`
- **Composite Primary Key**: `PRIMARY KEY (conversation_id, user_id)`
- **Foreign Keys**:
  - `conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE`
  - `user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE`
- **Columns**:
  - `theme text NOT NULL DEFAULT 'blue' CHECK (theme IN ('blue', 'purple', 'pink', 'green', 'orange', 'red'))`
  - `updated_at timestamptz NOT NULL DEFAULT now()`

## 3. Triggers & Atomic Database Functions (RPCs)

| Object | Type | Purpose |
| :--- | :--- | :--- |
| `handle_new_user()` | `AFTER INSERT ON auth.users` Trigger | Inserts a matching row into `public.profiles` (`username = NULL` for OAuth users, or validated username from `raw_user_meta_data` for email signup). |
| `set_updated_at()` | `BEFORE UPDATE` Trigger | Automatically keeps `updated_at` current on `profiles`, `conversations`, `messages`, `conversation_preferences`. |
| `protect_immutable_columns()` | `BEFORE UPDATE` Trigger | Blocks client updates to `conversations.type` / `direct_pair_key` / `created_by`, `messages.conversation_id` / `sender_id`, and `conversation_members.role` unless performed by a trusted `SECURITY DEFINER` RPC. |
| `validate_message_reply_same_conversation()` | `BEFORE INSERT OR UPDATE ON public.messages` Trigger | Rejects `reply_to_message_id` if the target message belongs to a different `conversation_id`. |
| `bump_conversation_last_message_at()` | `AFTER INSERT ON public.messages` Trigger | Updates `conversations.last_message_at = NEW.created_at` so sidebar ordering stays accurate. |
| `check_username_available(p_username text)` | `STABLE SECURITY DEFINER` RPC | Validates format and checks `lower(username)` uniqueness, returning `boolean` only (never leaks emails or profile rows). |
| `create_private_conversation(target_user_id uuid)` | `SECURITY DEFINER` RPC | Validates caller != target, computes `direct_pair_key`, returns existing conversation ID or atomically inserts `conversations` + 2 `conversation_members` rows. |
| `create_group_conversation(group_name text, member_ids uuid[])` | `SECURITY DEFINER` RPC | Atomically creates a `group` conversation, adds caller as `owner`, and adds initial participants as `member`. |
| `mark_conversation_read(p_conversation_id uuid)` | `SECURITY INVOKER` / `SECURITY DEFINER` RPC | Safely updates only `conversation_members.last_read_at = now()` for `(p_conversation_id, auth.uid())`. |
| `update_member_role(p_conversation_id uuid, p_target_user_id uuid, p_new_role text)` | `SECURITY DEFINER` RPC | Enforces `is_conversation_owner`, prevents demoting the sole owner, and updates `conversation_members.role`. |
| `search_users_by_username(query text)` | `STABLE` RPC / Query | Searches `profiles` strictly on `username ILIKE query || '%'` (excluding caller, only `username IS NOT NULL`), returning `id, username, display_name, avatar_url, created_at`. |
