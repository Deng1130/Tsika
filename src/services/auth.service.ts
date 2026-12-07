import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { LoginInput, SignupInput } from "@/lib/validations/auth.schema";

type TypedSupabaseClient = SupabaseClient<Database>;

export interface SignUpResult {
  needsEmailConfirmation: boolean;
}

/**
 * Registers a new user with email and password, passing validated username
 * and optional display_name in user metadata for the handle_new_user trigger.
 */
export async function signUpWithEmail(
  supabase: TypedSupabaseClient,
  input: SignupInput,
  siteUrl: string
): Promise<SignUpResult> {
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      emailRedirectTo: `${siteUrl}/auth/callback`,
      data: {
        username: input.username,
        display_name: input.displayName,
      },
    },
  });

  if (error) {
    if (error.message.toLowerCase().includes("database error")) {
      throw new Error(
        "That @username is already taken or invalid. Please choose another."
      );
    }
    throw new Error(error.message);
  }

  // Supabase returns an empty identities array when email already exists and confirmation is ON.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error("An account with this email already exists. Try signing in.");
  }

  return {
    needsEmailConfirmation: !data.session,
  };
}

/**
 * Signs in an existing user using email and password.
 */
export async function signInWithEmail(
  supabase: TypedSupabaseClient,
  input: LoginInput
): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({
    email: input.email,
    password: input.password,
  });

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Initiates Google OAuth PKCE sign-in, redirecting back to /auth/callback.
 */
export async function signInWithGoogle(
  supabase: TypedSupabaseClient,
  siteUrl: string
): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${siteUrl}/auth/callback`,
    },
  });

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Sends a password recovery email pointing to /auth/callback?next=/reset-password.
 */
export async function requestPasswordReset(
  supabase: TypedSupabaseClient,
  email: string,
  siteUrl: string
): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
  });

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Updates the currently authenticated user's password (used on /reset-password).
 */
export async function updatePassword(
  supabase: TypedSupabaseClient,
  password: string
): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Signs out the current user and clears the Supabase auth cookie session.
 */
export async function signOut(supabase: TypedSupabaseClient): Promise<void> {
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw new Error(error.message);
  }
}
