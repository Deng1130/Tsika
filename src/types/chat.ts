import type { Database } from "@/types/database";
import type { PublicProfile } from "@/types/profile";

export type ConversationRow = Database["public"]["Tables"]["conversations"]["Row"];
export type ConversationMemberRow =
  Database["public"]["Tables"]["conversation_members"]["Row"];
export type ConversationPreferenceRow =
  Database["public"]["Tables"]["conversation_preferences"]["Row"];

export type ConversationType = ConversationRow["type"];
export type ConversationRole = ConversationMemberRow["role"];
export type ConversationTheme = ConversationPreferenceRow["theme"];

export interface ConversationMemberWithProfile {
  conversation_id: string;
  user_id: string;
  role: ConversationRole;
  joined_at: string;
  last_read_at: string;
  profile: PublicProfile | null;
}

export interface ConversationSummary {
  id: string;
  type: ConversationType;
  name: string | null;
  avatar_url: string | null;
  created_by: string | null;
  last_message_at: string;
  created_at: string;
  updated_at: string;
  my_role: ConversationRole;
  my_last_read_at: string;
  other_member: PublicProfile | null;
  member_count: number;
  theme: ConversationTheme;
}

export interface ConversationDetails {
  id: string;
  type: ConversationType;
  name: string | null;
  avatar_url: string | null;
  created_by: string | null;
  last_message_at: string;
  created_at: string;
  updated_at: string;
  my_role: ConversationRole;
  members: ConversationMemberWithProfile[];
  theme: ConversationTheme;
}

export type MessageRow = Database["public"]["Tables"]["messages"]["Row"];
export type MessageReactionRow =
  Database["public"]["Tables"]["message_reactions"]["Row"];
export type MessageType = MessageRow["message_type"];

export interface MessageReplySnippet {
  id: string;
  sender_id: string | null;
  content: string | null;
  message_type: MessageType;
  deleted_at: string | null;
  sender: PublicProfile | null;
}

export interface MessageReactionItem {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
  user: PublicProfile | null;
}

export interface MessageReactionGroup {
  emoji: string;
  count: number;
  userHasReacted: boolean;
  reactors: {
    userId: string;
    username: string | null;
    displayName: string | null;
  }[];
}

export interface MessageWithRelations extends MessageRow {
  sender: PublicProfile | null;
  reply_to: MessageReplySnippet | null;
  reactions: MessageReactionItem[];
  optimisticStatus?: "sending" | "failed";
}

export interface MessageCursor {
  createdAt: string;
  id: string;
}

export interface MessagesPage {
  messages: MessageWithRelations[];
  hasMore: boolean;
  nextCursor: MessageCursor | null;
}
