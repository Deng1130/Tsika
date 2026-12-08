import { describe, expect, it, vi } from "vitest";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
} from "@/lib/validations/auth.schema";
import {
  avatarFileSchema,
  MAX_AVATAR_BYTES,
  usernameSchema,
} from "@/lib/validations/profile.schema";
import { searchUsersByUsername } from "@/services/profile.service";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

describe("auth validation schemas", () => {
  it("validates login credentials", () => {
    expect(
      loginSchema.safeParse({
        email: "  alex@example.com ",
        password: "password123",
      }).success
    ).toBe(true);

    expect(
      loginSchema.safeParse({ email: "not-an-email", password: "secret" })
        .success
    ).toBe(false);

    expect(
      loginSchema.safeParse({ email: "alex@example.com", password: "" }).success
    ).toBe(false);
  });

  it("enforces signup password bounds and username rules", () => {
    const valid = signupSchema.safeParse({
      email: "alex@example.com",
      password: "Password123!",
      username: "@alex_dev",
      displayName: "Alex",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.username).toBe("alex_dev");
    }

    expect(
      signupSchema.safeParse({
        email: "alex@example.com",
        password: "short",
        username: "alex_dev",
      }).success
    ).toBe(false);

    expect(
      signupSchema.safeParse({
        email: "alex@example.com",
        password: "a".repeat(73),
        username: "alex_dev",
      }).success
    ).toBe(false);
  });

  it("validates forgotPassword and resetPassword matching", () => {
    expect(
      forgotPasswordSchema.safeParse({ email: "alex@example.com" }).success
    ).toBe(true);

    expect(
      resetPasswordSchema.safeParse({
        password: "NewPassword123",
        confirmPassword: "DifferentPassword",
      }).success
    ).toBe(false);

    expect(
      resetPasswordSchema.safeParse({
        password: "NewPassword123",
        confirmPassword: "NewPassword123",
      }).success
    ).toBe(true);
  });
});

describe("username & avatar validation", () => {
  it("strips leading @, trims whitespace, and enforces 3-24 alphanumeric/underscore chars", () => {
    const parsed = usernameSchema.safeParse("  @@Tsika_User01  ");
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toBe("Tsika_User01");
    }

    expect(usernameSchema.safeParse("ab").success).toBe(false);
    expect(usernameSchema.safeParse("a".repeat(25)).success).toBe(false);
    expect(usernameSchema.safeParse("alex-smith").success).toBe(false);
    expect(usernameSchema.safeParse("alex@example.com").success).toBe(false);
  });

  it("enforces 5 MiB avatar size and allowed image MIME types", () => {
    expect(
      avatarFileSchema.safeParse({
        size: MAX_AVATAR_BYTES,
        type: "image/webp",
      }).success
    ).toBe(true);

    expect(
      avatarFileSchema.safeParse({
        size: MAX_AVATAR_BYTES + 1,
        type: "image/png",
      }).success
    ).toBe(false);

    expect(
      avatarFileSchema.safeParse({
        size: 1024,
        type: "image/svg+xml",
      }).success
    ).toBe(false);
  });
});

describe("searchUsersByUsername sanitization", () => {
  it("returns empty array for queries shorter than 2 characters without calling RPC", async () => {
    const rpcMock = vi.fn();
    const mockClient = { rpc: rpcMock } as unknown as SupabaseClient<Database>;

    expect(await searchUsersByUsername(mockClient, "")).toEqual([]);
    expect(await searchUsersByUsername(mockClient, "  @a ")).toEqual([]);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("strips leading @ and whitespace before calling search_users_by_username RPC", async () => {
    const rpcMock = vi.fn().mockResolvedValue({
      data: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          username: "alex",
          display_name: "Alex",
          avatar_url: null,
          created_at: "2026-12-08T00:00:00Z",
        },
      ],
      error: null,
    });
    const mockClient = { rpc: rpcMock } as unknown as SupabaseClient<Database>;

    const results = await searchUsersByUsername(mockClient, "  @@al  ");

    expect(rpcMock).toHaveBeenCalledWith("search_users_by_username", {
      p_query: "al",
    });
    expect(results).toHaveLength(1);
    expect(results[0]?.username).toBe("alex");
  });
});
