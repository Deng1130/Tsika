import { z } from "zod";

export const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,24}$/;
export const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MiB
export const ALLOWED_AVATAR_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const usernameSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(/^@+/, ""))
  .pipe(
    z
      .string()
      .min(3, "Username must be at least 3 characters.")
      .max(24, "Username must be 24 characters or fewer.")
      .regex(
        USERNAME_REGEX,
        "Username can only contain letters, numbers, and underscores."
      )
  );

export const displayNameSchema = z
  .string()
  .trim()
  .max(50, "Display name must be 50 characters or fewer.")
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

export const onboardingSchema = z.object({
  username: usernameSchema,
  displayName: displayNameSchema,
});

export const profileUpdateSchema = z.object({
  username: usernameSchema,
  displayName: displayNameSchema,
});

export const avatarFileSchema = z.object({
  size: z
    .number()
    .max(MAX_AVATAR_BYTES, "Avatar image must be 5 MB or smaller."),
  type: z.enum(ALLOWED_AVATAR_MIME_TYPES, {
    message: "Avatar must be a JPEG, PNG, WebP, or GIF image.",
  }),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
