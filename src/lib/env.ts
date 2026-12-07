import { z } from "zod";

/**
 * Schema for public environment variables safe to expose to the browser.
 * Never add SUPABASE_SERVICE_ROLE_KEY or private secrets here.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z
    .string()
    .url("NEXT_PUBLIC_SUPABASE_URL must be a valid Supabase project URL."),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z
    .string()
    .min(1, "NEXT_PUBLIC_SUPABASE_ANON_KEY is required."),
  NEXT_PUBLIC_SITE_URL: z
    .string()
    .url("NEXT_PUBLIC_SITE_URL must be a valid origin URL.")
    .default("http://localhost:3000"),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

function readRawPublicEnv() {
  // Access each NEXT_PUBLIC_* key directly so Next.js can inline them in client bundles.
  return {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SITE_URL:
      process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  };
}

/**
 * Returns true when public Supabase environment variables are present and valid.
 * Useful for graceful status checks before .env.local is configured.
 */
export function hasSupabaseEnv(): boolean {
  return publicEnvSchema.safeParse(readRawPublicEnv()).success;
}

/**
 * Validates and returns Tsika's public environment variables.
 * Throws a descriptive error if .env.local is missing or malformed.
 */
export function getPublicEnv(): PublicEnv {
  const parsed = publicEnvSchema.safeParse(readRawPublicEnv());

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `- ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");

    throw new Error(
      `Invalid or missing public environment variables. Copy .env.example to .env.local and fill in your Supabase credentials:\n${details}`
    );
  }

  return parsed.data;
}
