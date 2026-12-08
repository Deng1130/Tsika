import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_CONVERSATION_THEME,
  normalizeConversationTheme,
} from "@/lib/themes";
import {
  createGroupSchema,
  updateGroupSchema,
} from "@/lib/validations/conversation.schema";
import { avatarFileSchema } from "@/lib/validations/profile.schema";
import type {
  ConversationDetails,
  ConversationMemberWithProfile,
  ConversationRole,
  ConversationSummary,
  ConversationTheme,
} from "@/types/chat";
import type { Database } from "@/types/database";
import type { PublicProfile } from "@/types/profile";

type TypedSupabaseClient = SupabaseClient<Database>;

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const ROLE_ORDER: Record<ConversationRole, number> = {
  owner: 0,
  admin: 1,
  member: 2,
};

interface RawMemberQueryRow {
  conversation_id: string;
  user_id: string;
  role: ConversationRole;
  joined_at: string;
  last_read_at: string;
  profiles: PublicProfile | null;
}

interface RawConversationQueryRow {
  id: string;
  type: "private" | "group";
  name: string | null;
  avatar_url: string | null;
  created_by: string | null;
  last_message_at: string;
  created_at: string;
  updated_at: string;
  conversation_members: RawMemberQueryRow[];
}

function normalizeMember(
  raw: RawMemberQueryRow
): ConversationMemberWithProfile {
  return {
    conversation_id: raw.conversation_id,
    user_id: raw.user_id,
    role: raw.role,
    joined_at: raw.joined_at,
    last_read_at: raw.last_read_at,
    profile: raw.profiles ?? null,
  };
}

/**
 * Lists all conversations the authenticated user belongs to, ordered by latest activity.
 */
export async function listUserConversations(
  supabase: TypedSupabaseClient,
  userId: string
): Promise<ConversationSummary[]> {
  const [conversationsRes, preferencesRes] = await Promise.all([
    supabase
      .from("conversations")
      .select(
        `
      id,
      type,
      name,
      avatar_url,
      created_by,
      last_message_at,
      created_at,
      updated_at,
      conversation_members (
        conversation_id,
        user_id,
        role,
        joined_at,
        last_read_at,
        profiles (
          id,
          username,
          display_name,
          avatar_url,
          created_at
        )
      )
    `
      )
      .order("last_message_at", { ascending: false }),
    supabase
      .from("conversation_preferences")
      .select("conversation_id, theme")
      .eq("user_id", userId),
  ]);

  if (conversationsRes.error) {
    throw new Error(conversationsRes.error.message);
  }

  const themeMap = new Map<string, ConversationTheme>();
  if (!preferencesRes.error && preferencesRes.data) {
    for (const pref of preferencesRes.data) {
      themeMap.set(
        pref.conversation_id,
        normalizeConversationTheme(pref.theme)
      );
    }
  }

  const rows = (conversationsRes.data ?? []) as unknown as RawConversationQueryRow[];

  return rows.map((row) => {
    const members = row.conversation_members ?? [];
    const myMember = members.find((m) => m.user_id === userId);
    const otherMember =
      row.type === "private"
        ? members.find((m) => m.user_id !== userId)?.profiles ?? null
        : null;

    return {
      id: row.id,
      type: row.type,
      name: row.name,
      avatar_url: row.avatar_url,
      created_by: row.created_by,
      last_message_at: row.last_message_at,
      created_at: row.created_at,
      updated_at: row.updated_at,
      my_role: myMember?.role ?? "member",
      my_last_read_at: myMember?.last_read_at ?? row.created_at,
      other_member: otherMember,
      member_count: members.length,
      theme: themeMap.get(row.id) ?? DEFAULT_CONVERSATION_THEME,
    };
  });
}

/**
 * Fetches full conversation metadata and member list for an authorized member.
 * Returns null if the conversation does not exist or the user is not a member (RLS).
 */
export async function getConversationDetails(
  supabase: TypedSupabaseClient,
  conversationId: string,
  userId: string
): Promise<ConversationDetails | null> {
  const [conversationRes, preferenceRes] = await Promise.all([
    supabase
      .from("conversations")
      .select(
        `
      id,
      type,
      name,
      avatar_url,
      created_by,
      last_message_at,
      created_at,
      updated_at,
      conversation_members (
        conversation_id,
        user_id,
        role,
        joined_at,
        last_read_at,
        profiles (
          id,
          username,
          display_name,
          avatar_url,
          created_at
        )
      )
    `
      )
      .eq("id", conversationId)
      .maybeSingle(),
    supabase
      .from("conversation_preferences")
      .select("theme")
      .eq("conversation_id", conversationId)
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  if (conversationRes.error) {
    throw new Error(conversationRes.error.message);
  }

  if (!conversationRes.data) {
    return null;
  }

  const row = conversationRes.data as unknown as RawConversationQueryRow;
  const members = (row.conversation_members ?? [])
    .map(normalizeMember)
    .sort((a, b) => {
      const roleDiff = ROLE_ORDER[a.role] - ROLE_ORDER[b.role];
      if (roleDiff !== 0) return roleDiff;
      return a.joined_at.localeCompare(b.joined_at);
    });

  const myMember = members.find((m) => m.user_id === userId);
  if (!myMember) {
    return null;
  }

  const theme =
    !preferenceRes.error && preferenceRes.data
      ? normalizeConversationTheme(preferenceRes.data.theme)
      : DEFAULT_CONVERSATION_THEME;

  return {
    id: row.id,
    type: row.type,
    name: row.name,
    avatar_url: row.avatar_url,
    created_by: row.created_by,
    last_message_at: row.last_message_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    my_role: myMember.role,
    members,
    theme,
  };
}

/**
 * Atomically creates or resumes a 1:1 private conversation with targetUserId.
 */
export async function createPrivateConversation(
  supabase: TypedSupabaseClient,
  targetUserId: string
): Promise<string> {
  const { data, error } = await supabase.rpc("create_private_conversation", {
    target_user_id: targetUserId,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Atomically creates a group conversation and optionally uploads its group avatar.
 */
export async function createGroupConversation(
  supabase: TypedSupabaseClient,
  input: {
    name: string;
    memberIds: string[];
    avatarFile?: File | null;
  }
): Promise<string> {
  const parsed = createGroupSchema.safeParse({
    name: input.name,
    memberIds: input.memberIds,
  });

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid group conversation details."
    );
  }

  const { data: conversationId, error } = await supabase.rpc(
    "create_group_conversation",
    {
      group_name: parsed.data.name,
      member_ids: parsed.data.memberIds,
    }
  );

  if (error) {
    throw new Error(error.message);
  }

  if (input.avatarFile) {
    await uploadGroupAvatar(supabase, conversationId, input.avatarFile);
  }

  return conversationId;
}

/**
 * Updates a group's name (requires owner or admin via RLS).
 */
export async function updateGroupName(
  supabase: TypedSupabaseClient,
  conversationId: string,
  name: string
): Promise<void> {
  const parsed = updateGroupSchema.safeParse({ name });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid group name.");
  }

  const { error } = await supabase
    .from("conversations")
    .update({ name: parsed.data.name })
    .eq("id", conversationId);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Validates and uploads a group avatar to `avatars/group-{conversationId}/avatar.{ext}`
 * and saves the public URL on `conversations.avatar_url`.
 */
export async function uploadGroupAvatar(
  supabase: TypedSupabaseClient,
  conversationId: string,
  file: File
): Promise<string> {
  const parsed = avatarFileSchema.safeParse({
    size: file.size,
    type: file.type,
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid avatar file.");
  }

  const ext = MIME_TO_EXT[file.type] ?? "png";
  const path = `group-${conversationId}/avatar.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(path, file, {
      upsert: true,
      contentType: file.type,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
  const cacheBustedUrl = `${urlData.publicUrl}?t=${Date.now()}`;

  const { error: updateError } = await supabase
    .from("conversations")
    .update({ avatar_url: cacheBustedUrl })
    .eq("id", conversationId);

  if (updateError) {
    throw new Error(updateError.message);
  }

  return cacheBustedUrl;
}

/**
 * Adds new participants as `member` to a group conversation (owner/admin only via RLS).
 */
export async function addGroupMembers(
  supabase: TypedSupabaseClient,
  conversationId: string,
  userIds: string[]
): Promise<void> {
  if (userIds.length === 0) return;

  const rows = userIds.map((userId) => ({
    conversation_id: conversationId,
    user_id: userId,
    role: "member" as const,
  }));

  const { error } = await supabase.from("conversation_members").insert(rows);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Removes a participant from a group conversation (enforced by RLS).
 */
export async function removeGroupMember(
  supabase: TypedSupabaseClient,
  conversationId: string,
  targetUserId: string
): Promise<void> {
  const { error } = await supabase
    .from("conversation_members")
    .delete()
    .eq("conversation_id", conversationId)
    .eq("user_id", targetUserId);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Promotes/demotes a group member or transfers ownership (owner only via RPC).
 */
export async function updateMemberRole(
  supabase: TypedSupabaseClient,
  conversationId: string,
  targetUserId: string,
  newRole: ConversationRole
): Promise<void> {
  const { error } = await supabase.rpc("update_member_role", {
    p_conversation_id: conversationId,
    p_target_user_id: targetUserId,
    p_new_role: newRole,
  });

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Leaves a group conversation (non-owners only; sole owner must transfer or delete).
 */
export async function leaveGroupConversation(
  supabase: TypedSupabaseClient,
  conversationId: string,
  userId: string
): Promise<void> {
  const { error } = await supabase
    .from("conversation_members")
    .delete()
    .eq("conversation_id", conversationId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Deletes an entire group conversation (owner only via RLS).
 */
export async function deleteGroupConversation(
  supabase: TypedSupabaseClient,
  conversationId: string
): Promise<void> {
  const { error } = await supabase
    .from("conversations")
    .delete()
    .eq("id", conversationId);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Marks a conversation as read for the authenticated caller.
 */
export async function markConversationRead(
  supabase: TypedSupabaseClient,
  conversationId: string
): Promise<void> {
  const { error } = await supabase.rpc("mark_conversation_read", {
    p_conversation_id: conversationId,
  });

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Upserts the authenticated user's personal accent theme for a conversation.
 */
export async function upsertConversationTheme(
  supabase: TypedSupabaseClient,
  conversationId: string,
  userId: string,
  theme: ConversationTheme
): Promise<ConversationTheme> {
  const normalized = normalizeConversationTheme(theme);

  const { error } = await supabase.from("conversation_preferences").upsert(
    {
      conversation_id: conversationId,
      user_id: userId,
      theme: normalized,
    },
    {
      onConflict: "conversation_id,user_id",
    }
  );

  if (error) {
    throw new Error(error.message);
  }

  return normalized;
}
