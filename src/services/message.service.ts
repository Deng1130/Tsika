import type { SupabaseClient } from "@supabase/supabase-js";
import {
  sendMediaMessageSchema,
  sendMessageSchema,
  toggleReactionSchema,
  type SendMediaMessageInput,
  type SendMessageInput,
} from "@/lib/validations/message.schema";
import type {
  MessageCursor,
  MessageReactionItem,
  MessageReactionRow,
  MessageReplySnippet,
  MessageRow,
  MessagesPage,
  MessageWithRelations,
} from "@/types/chat";
import type { Database } from "@/types/database";
import type { PublicProfile } from "@/types/profile";

type TypedSupabaseClient = SupabaseClient<Database>;

const PUBLIC_PROFILE_COLUMNS =
  "id, username, display_name, avatar_url, created_at";

async function fetchProfilesMap(
  supabase: TypedSupabaseClient,
  userIds: string[]
): Promise<Map<string, PublicProfile>> {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  const map = new Map<string, PublicProfile>();
  if (uniqueIds.length === 0) return map;

  const { data, error } = await supabase
    .from("profiles")
    .select(PUBLIC_PROFILE_COLUMNS)
    .in("id", uniqueIds);

  if (error) {
    throw new Error(error.message);
  }

  for (const row of data ?? []) {
    if (row.username) {
      map.set(row.id, {
        id: row.id,
        username: row.username,
        display_name: row.display_name,
        avatar_url: row.avatar_url,
        created_at: row.created_at,
      });
    }
  }
  return map;
}

export async function hydrateMessages(
  supabase: TypedSupabaseClient,
  rows: MessageRow[]
): Promise<MessageWithRelations[]> {
  if (rows.length === 0) return [];

  const messageIds = rows.map((r) => r.id);
  const replyIds = Array.from(
    new Set(
      rows
        .map((r) => r.reply_to_message_id)
        .filter((id): id is string => Boolean(id))
    )
  );

  // Fetch reply targets and reactions in parallel
  const [replyResult, reactionsResult] = await Promise.all([
    replyIds.length > 0
      ? supabase
          .from("messages")
          .select("id, sender_id, content, message_type, deleted_at")
          .in("id", replyIds)
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from("message_reactions")
      .select("id, message_id, user_id, emoji, created_at")
      .in("message_id", messageIds)
      .order("created_at", { ascending: true }),
  ]);

  if (replyResult.error) {
    throw new Error(replyResult.error.message);
  }
  if (reactionsResult.error) {
    throw new Error(reactionsResult.error.message);
  }

  const replyRows = replyResult.data ?? [];
  const reactionRows = (reactionsResult.data ?? []) as MessageReactionRow[];

  // Collect all profile IDs needed across senders, reply senders, and reactors
  const profileIds: string[] = [];
  for (const r of rows) {
    if (r.sender_id) profileIds.push(r.sender_id);
  }
  for (const reply of replyRows) {
    if (reply.sender_id) profileIds.push(reply.sender_id);
  }
  for (const reaction of reactionRows) {
    profileIds.push(reaction.user_id);
  }

  const profilesMap = await fetchProfilesMap(supabase, profileIds);

  const replyMap = new Map<string, MessageReplySnippet>();
  for (const reply of replyRows) {
    replyMap.set(reply.id, {
      id: reply.id,
      sender_id: reply.sender_id,
      content: reply.content,
      message_type: reply.message_type,
      deleted_at: reply.deleted_at,
      sender: reply.sender_id ? profilesMap.get(reply.sender_id) ?? null : null,
    });
  }

  const reactionsByMessage = new Map<string, MessageReactionItem[]>();
  for (const reaction of reactionRows) {
    const list = reactionsByMessage.get(reaction.message_id) ?? [];
    list.push({
      id: reaction.id,
      message_id: reaction.message_id,
      user_id: reaction.user_id,
      emoji: reaction.emoji,
      created_at: reaction.created_at,
      user: profilesMap.get(reaction.user_id) ?? null,
    });
    reactionsByMessage.set(reaction.message_id, list);
  }

  return rows.map((row) => ({
    ...row,
    sender: row.sender_id ? profilesMap.get(row.sender_id) ?? null : null,
    reply_to: row.reply_to_message_id
      ? replyMap.get(row.reply_to_message_id) ?? null
      : null,
    reactions: reactionsByMessage.get(row.id) ?? [],
  }));
}

export async function fetchMessagesPage(
  supabase: TypedSupabaseClient,
  conversationId: string,
  cursor?: MessageCursor | null,
  limit = 30
): Promise<MessagesPage> {
  let query = supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);

  if (cursor) {
    query = query.or(
      `created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`
    );
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  const rawRows = (data ?? []) as MessageRow[];
  const hasMore = rawRows.length > limit;
  const pageRows = hasMore ? rawRows.slice(0, limit) : rawRows;

  // Hydrate and reverse so oldest is at index 0, newest at end
  const hydrated = await hydrateMessages(supabase, pageRows);
  hydrated.reverse();

  const oldest = hydrated[0];
  const nextCursor: MessageCursor | null =
    hasMore && oldest
      ? { createdAt: oldest.created_at, id: oldest.id }
      : null;

  return {
    messages: hydrated,
    hasMore,
    nextCursor,
  };
}

export async function fetchMessagesSince(
  supabase: TypedSupabaseClient,
  conversationId: string,
  sinceCreatedAt: string
): Promise<MessageWithRelations[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .gte("created_at", sinceCreatedAt)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(100);

  if (error) {
    throw new Error(error.message);
  }

  return hydrateMessages(supabase, (data ?? []) as MessageRow[]);
}

export async function fetchMessageById(
  supabase: TypedSupabaseClient,
  messageId: string
): Promise<MessageWithRelations | null> {
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("id", messageId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  if (!data) return null;

  const hydrated = await hydrateMessages(supabase, [data as MessageRow]);
  return hydrated[0] ?? null;
}

export async function sendMessage(
  supabase: TypedSupabaseClient,
  payload: SendMessageInput
): Promise<MessageWithRelations> {
  const parsed = sendMessageSchema.parse(payload);

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("You must be signed in to send messages.");
  }

  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: parsed.conversationId,
      sender_id: user.id,
      content: parsed.content,
      reply_to_message_id: parsed.replyToMessageId ?? null,
      message_type: "text",
    })
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  const hydrated = await hydrateMessages(supabase, [data as MessageRow]);
  if (!hydrated[0]) {
    throw new Error("Failed to load sent message.");
  }
  return hydrated[0];
}

export async function sendMediaMessage(
  supabase: TypedSupabaseClient,
  payload: SendMediaMessageInput
): Promise<MessageWithRelations> {
  const parsed = sendMediaMessageSchema.parse(payload);

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("You must be signed in to send media.");
  }

  const trimmedCaption = parsed.content?.trim();
  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: parsed.conversationId,
      sender_id: user.id,
      content: trimmedCaption ? trimmedCaption : null,
      reply_to_message_id: parsed.replyToMessageId ?? null,
      message_type: parsed.messageType,
      media_path: parsed.mediaPath,
      media_mime_type: parsed.mediaMimeType,
      media_size_bytes: parsed.mediaSizeBytes,
    })
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  const hydrated = await hydrateMessages(supabase, [data as MessageRow]);
  if (!hydrated[0]) {
    throw new Error("Failed to load sent media message.");
  }
  return hydrated[0];
}

export async function softDeleteMessage(
  supabase: TypedSupabaseClient,
  messageId: string
): Promise<MessageRow> {
  const deletedAt = new Date().toISOString();
  const { data, error } = await supabase
    .from("messages")
    .update({ deleted_at: deletedAt })
    .eq("id", messageId)
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data as MessageRow;
}

export async function toggleReaction(
  supabase: TypedSupabaseClient,
  messageId: string,
  emoji: string
): Promise<
  | { action: "added"; reaction: MessageReactionRow }
  | { action: "removed"; reactionId: string }
> {
  const parsed = toggleReactionSchema.parse({ messageId, emoji });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("You must be signed in to react to messages.");
  }

  const { data: existing, error: lookupError } = await supabase
    .from("message_reactions")
    .select("id")
    .eq("message_id", parsed.messageId)
    .eq("user_id", user.id)
    .eq("emoji", parsed.emoji)
    .maybeSingle();

  if (lookupError) {
    throw new Error(lookupError.message);
  }

  if (existing) {
    const { error: deleteError } = await supabase
      .from("message_reactions")
      .delete()
      .eq("id", existing.id);

    if (deleteError) {
      throw new Error(deleteError.message);
    }

    return { action: "removed", reactionId: existing.id };
  }

  const { data: inserted, error: insertError } = await supabase
    .from("message_reactions")
    .insert({
      message_id: parsed.messageId,
      user_id: user.id,
      emoji: parsed.emoji,
    })
    .select("*")
    .single();

  if (insertError) {
    throw new Error(insertError.message);
  }

  return { action: "added", reaction: inserted as MessageReactionRow };
}
