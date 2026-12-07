# 04 — Security Rules & Row Level Security (RLS)

## 1. Core Security Principles

1. **Zero Trust in the UI**: Hiding a button in React is never security. Every rule is enforced inside PostgreSQL RLS and Supabase Storage policies.
2. **RLS Enabled on Every Table**: Every table in `public` MUST have `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`.
3. **No Service Role Keys in Frontend**: `SUPABASE_SERVICE_ROLE_KEY` is never exposed to browser code or `NEXT_PUBLIC_*` environment variables.
4. **Preventing RLS Infinite Recursion**: Querying `conversation_members` inside a `conversation_members` RLS policy causes PostgreSQL infinite recursion (`42P17`). We avoid this using `SECURITY DEFINER` helper functions with fixed `search_path = public`:
   - `public.is_conversation_member(p_conversation_id uuid, p_user_id uuid) RETURNS boolean`
   - `public.is_conversation_admin(p_conversation_id uuid, p_user_id uuid) RETURNS boolean` (checks `role IN ('owner', 'admin')`)
   - `public.is_conversation_owner(p_conversation_id uuid, p_user_id uuid) RETURNS boolean`

## 2. Per-Table RLS Policy Matrix

| Table | `SELECT` | `INSERT` | `UPDATE` | `DELETE` |
| :--- | :--- | :--- | :--- | :--- |
| **`profiles`** | Authenticated users can read public profile fields (`id, username, display_name, avatar_url, created_at`) where `username IS NOT NULL` or `id = auth.uid()`. | Handled by `auth.users` trigger only. | `auth.uid() = id` only. | Cascade from `auth.users` only. |
| **`conversations`** | `is_conversation_member(id, auth.uid())` | Created via `create_private_conversation` / `create_group_conversation` RPCs (validates caller & `created_by = auth.uid()`). | Group only: `is_conversation_admin(id, auth.uid())` (`BEFORE UPDATE` trigger blocks changing `type`, `direct_pair_key`, or `created_by`). | Group owner only: `is_conversation_owner(id, auth.uid())`. |
| **`conversation_members`** | `is_conversation_member(conversation_id, auth.uid())` | Group only: `is_conversation_admin(conversation_id, auth.uid())` (cannot add self-elevated `owner` or alter `private` chats). | Self can update `last_read_at` (via `mark_conversation_read` or `BEFORE UPDATE` trigger blocking `role` tampering); Group `owner` changes roles exclusively via `update_member_role` RPC. | Self can leave group (`user_id = auth.uid()` if not sole owner), or `is_conversation_admin` can remove lower-ranked members in groups. |
| **`messages`** | `is_conversation_member(conversation_id, auth.uid())` | `auth.uid() = sender_id AND is_conversation_member(conversation_id, auth.uid())` | `auth.uid() = sender_id AND is_conversation_member(conversation_id, auth.uid())` (`BEFORE UPDATE` trigger prevents mutating `sender_id` or `conversation_id`). | Denied for hard deletes in V1 (use `deleted_at` soft-delete or owner cascade). |
| **`message_reactions`** | `EXISTS (SELECT 1 FROM messages m WHERE m.id = message_id AND is_conversation_member(m.conversation_id, auth.uid()))` | `auth.uid() = user_id` AND member of parent message's conversation. | Not needed (toggle = delete + insert). | `auth.uid() = user_id` AND member of parent message's conversation. |
| **`conversation_preferences`** | `auth.uid() = user_id AND is_conversation_member(conversation_id, auth.uid())` | `auth.uid() = user_id AND is_conversation_member(conversation_id, auth.uid())` | `auth.uid() = user_id AND is_conversation_member(conversation_id, auth.uid())` | Cascade only. |

## 3. Mapping to Security Requirements (Master Prompt Section 5)

| Requirement | How It Is Enforced |
| :--- | :--- |
| 1. Only access own conversations | `is_conversation_member(id, auth.uid())` on `conversations` & `conversation_members`. |
| 2. Cannot read private messages of others | `messages` `SELECT` policy requires `is_conversation_member`. |
| 3. Cannot modify another user's profile | `profiles` `UPDATE` policy enforces `auth.uid() = id`. |
| 4. Cannot impersonate another sender | `messages` `INSERT` requires `auth.uid() = sender_id`. |
| 5. Cannot make unauthorized group membership changes | `conversation_members` `INSERT`/`UPDATE`/`DELETE` checks `is_conversation_admin` / `is_conversation_owner` and blocks modifying `private` chat membership. |
| 6. Cannot react on behalf of others | `message_reactions` `INSERT`/`DELETE` enforces `auth.uid() = user_id`. |
| 7. Cannot upload files into unauthorized conversations | `storage.objects` `INSERT` on `conversation-media` verifies `bucket_id = 'conversation-media'`, folder segment 1 is a valid `conversation_id` the user belongs to, and folder segment 2 equals `auth.uid()::text`. |
| 8. Cannot access another conversation's private media | `conversation-media` bucket has `public = false`; `storage.objects` `SELECT` requires `is_conversation_member` on folder segment 1. |
| 9. Public user search returns safe fields only | `profiles` has no email column; search queries select only `id, username, display_name, avatar_url, created_at` matching `username`. |
| 10. Service role key never in frontend | Enforced by `src/lib/env.ts` and security audit checklist in Phase 08. |

## 4. Storage Bucket RLS Policies (`storage.objects`)

| Bucket | Visibility | `SELECT` Policy | `INSERT` Policy | `UPDATE` / `DELETE` Policy |
| :--- | :--- | :--- | :--- | :--- |
| **`conversation-media`** | Private (`public = false`, 15 MiB limit) | Authenticated user where `bucket_id = 'conversation-media'` AND `is_conversation_member((storage.foldername(name))[1]::uuid, auth.uid())`. | Authenticated user where `bucket_id = 'conversation-media'`, `(storage.foldername(name))[2] = auth.uid()::text`, AND `is_conversation_member((storage.foldername(name))[1]::uuid, auth.uid())`. | Owner of object (`(storage.foldername(name))[2] = auth.uid()::text`) and conversation member only. |
| **`avatars`** | Public-read or signed URL (`5 MiB` image-only limit) | Authenticated/public read on `bucket_id = 'avatars'`. | Authenticated user where `bucket_id = 'avatars'` AND `(storage.foldername(name))[1] = auth.uid()::text` (for user avatars) or `group-<conv_id>` where `is_conversation_admin` is true. | Same user (`(storage.foldername(name))[1] = auth.uid()::text`) or group admin for group avatars. |

## 5. Column-Immutability Guardrails

PostgreSQL RLS policies check row access, not individual modified columns. To stop an authenticated user from sending a crafted `PATCH` request that elevates `conversation_members.role = 'owner'` or changes `messages.sender_id`:
- A `BEFORE UPDATE` trigger (`protect_immutable_columns()`) rejects changes to protected columns unless the transaction sets a local session flag inside a `SECURITY DEFINER` RPC (e.g., `SET LOCAL tsika.trusted_rpc = '1'` inside `update_member_role`).
