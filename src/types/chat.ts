import type { Database } from "@/types/database";
import type { PublicProfile } from "@/types/profile";

export type ConversationRow = Database["public"]["Tables"]["conversations"]["Row"];
export type ConversationMemberRow =
  Database["public"]["Tables"]["conversation_members"]["Row"];

export type ConversationType = ConversationRow["type"];
export type ConversationRole = ConversationMemberRow["role"];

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
}
