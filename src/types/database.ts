export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string | null;
          display_name: string | null;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username?: string | null;
          display_name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          username?: string | null;
          display_name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      conversations: {
        Row: {
          id: string;
          type: "private" | "group";
          name: string | null;
          avatar_url: string | null;
          direct_pair_key: string | null;
          created_by: string | null;
          last_message_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          type: "private" | "group";
          name?: string | null;
          avatar_url?: string | null;
          direct_pair_key?: string | null;
          created_by?: string | null;
          last_message_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          type?: "private" | "group";
          name?: string | null;
          avatar_url?: string | null;
          direct_pair_key?: string | null;
          created_by?: string | null;
          last_message_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "conversations_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      conversation_members: {
        Row: {
          conversation_id: string;
          user_id: string;
          role: "owner" | "admin" | "member";
          joined_at: string;
          last_read_at: string;
        };
        Insert: {
          conversation_id: string;
          user_id: string;
          role?: "owner" | "admin" | "member";
          joined_at?: string;
          last_read_at?: string;
        };
        Update: {
          conversation_id?: string;
          user_id?: string;
          role?: "owner" | "admin" | "member";
          joined_at?: string;
          last_read_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "conversation_members_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversation_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          sender_id: string | null;
          reply_to_message_id: string | null;
          content: string | null;
          message_type: "text" | "image" | "video" | "system";
          media_path: string | null;
          media_mime_type: string | null;
          media_size_bytes: number | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          sender_id?: string | null;
          reply_to_message_id?: string | null;
          content?: string | null;
          message_type?: "text" | "image" | "video" | "system";
          media_path?: string | null;
          media_mime_type?: string | null;
          media_size_bytes?: number | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          conversation_id?: string;
          sender_id?: string | null;
          reply_to_message_id?: string | null;
          content?: string | null;
          message_type?: "text" | "image" | "video" | "system";
          media_path?: string | null;
          media_mime_type?: string | null;
          media_size_bytes?: number | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_reply_to_message_id_fkey";
            columns: ["reply_to_message_id"];
            isOneToOne: false;
            referencedRelation: "messages";
            referencedColumns: ["id"];
          },
        ];
      };
      message_reactions: {
        Row: {
          id: string;
          message_id: string;
          user_id: string;
          emoji: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          message_id: string;
          user_id: string;
          emoji: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          message_id?: string;
          user_id?: string;
          emoji?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "message_reactions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      conversation_preferences: {
        Row: {
          conversation_id: string;
          user_id: string;
          theme: "blue" | "purple" | "pink" | "green" | "orange" | "red";
          updated_at: string;
        };
        Insert: {
          conversation_id: string;
          user_id: string;
          theme?: "blue" | "purple" | "pink" | "green" | "orange" | "red";
          updated_at?: string;
        };
        Update: {
          conversation_id?: string;
          user_id?: string;
          theme?: "blue" | "purple" | "pink" | "green" | "orange" | "red";
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "conversation_preferences_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversation_preferences_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      check_username_available: {
        Args: {
          p_username: string;
        };
        Returns: boolean;
      };
      search_users_by_username: {
        Args: {
          p_query: string;
        };
        Returns: {
          id: string;
          username: string;
          display_name: string | null;
          avatar_url: string | null;
          created_at: string;
        }[];
      };
      create_private_conversation: {
        Args: {
          target_user_id: string;
        };
        Returns: string;
      };
      create_group_conversation: {
        Args: {
          group_name: string;
          member_ids: string[];
        };
        Returns: string;
      };
      mark_conversation_read: {
        Args: {
          p_conversation_id: string;
        };
        Returns: undefined;
      };
      update_member_role: {
        Args: {
          p_conversation_id: string;
          p_target_user_id: string;
          p_new_role: string;
        };
        Returns: undefined;
      };
      is_conversation_member: {
        Args: {
          p_conversation_id: string;
          p_user_id: string;
        };
        Returns: boolean;
      };
      is_conversation_admin: {
        Args: {
          p_conversation_id: string;
          p_user_id: string;
        };
        Returns: boolean;
      };
      is_conversation_owner: {
        Args: {
          p_conversation_id: string;
          p_user_id: string;
        };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
