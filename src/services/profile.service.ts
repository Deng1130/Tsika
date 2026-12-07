import type { SupabaseClient } from "@supabase/supabase-js";
import { avatarFileSchema } from "@/lib/validations/profile.schema";
import type { Database } from "@/types/database";
import type {
  ProfileRow,
  ProfileUpdatePayload,
  PublicProfile,
} from "@/types/profile";

type TypedSupabaseClient = SupabaseClient<Database>;

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

/**
 * Fetches the authenticated user's profile row from public.profiles.
 */
export async function getMyProfile(
  supabase: TypedSupabaseClient,
  userId: string
): Promise<ProfileRow | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url, created_at, updated_at")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Checks case-insensitive username availability via RPC (returns boolean only).
 */
export async function checkUsernameAvailable(
  supabase: TypedSupabaseClient,
  username: string
): Promise<boolean> {
  const { data, error } = await supabase.rpc("check_username_available", {
    p_username: username,
  });

  if (error) {
    throw new Error(error.message);
  }

  return Boolean(data);
}

/**
 * Updates the current user's profile fields (username, display_name, avatar_url).
 */
export async function updateMyProfile(
  supabase: TypedSupabaseClient,
  userId: string,
  payload: ProfileUpdatePayload
): Promise<ProfileRow> {
  const { data, error } = await supabase
    .from("profiles")
    .update(payload)
    .eq("id", userId)
    .select("id, username, display_name, avatar_url, created_at, updated_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error("That @username is already taken. Please choose another.");
    }
    throw new Error(error.message);
  }

  return data;
}

/**
 * Validates and uploads a user avatar to the `avatars` bucket and saves its URL.
 */
export async function uploadAvatar(
  supabase: TypedSupabaseClient,
  userId: string,
  file: File
): Promise<ProfileRow> {
  const parsed = avatarFileSchema.safeParse({
    size: file.size,
    type: file.type,
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid avatar file.");
  }

  const ext = MIME_TO_EXT[file.type] ?? "png";
  const path = `${userId}/avatar.${ext}`;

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

  return updateMyProfile(supabase, userId, { avatar_url: cacheBustedUrl });
}

/**
 * Searches onboarded users strictly by @username (minimum 2 characters).
 */
export async function searchUsersByUsername(
  supabase: TypedSupabaseClient,
  query: string
): Promise<PublicProfile[]> {
  const trimmed = query.trim().replace(/^@+/, "");
  if (trimmed.length < 2) {
    return [];
  }

  const { data, error } = await supabase.rpc("search_users_by_username", {
    p_query: trimmed,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}
