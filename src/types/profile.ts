import type { Database } from "@/types/database";

export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

/**
 * Public-safe profile fields returned by username search and profile views.
 * Never includes private email addresses.
 */
export interface PublicProfile {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
}

export interface ProfileUpdatePayload {
  username?: string;
  display_name?: string | null;
  avatar_url?: string | null;
}
