import { describe, expect, it, vi } from "vitest";
import { groupReactions } from "@/lib/reactions";
import {
  CONVERSATION_THEMES,
  DEFAULT_CONVERSATION_THEME,
  getConversationThemeConfig,
  isValidConversationTheme,
  normalizeConversationTheme,
} from "@/lib/themes";
import { toggleReaction } from "@/services/message.service";
import type { MessageReactionItem } from "@/types/chat";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const MSG_ID = "11111111-1111-4111-8111-111111111111";
const USER_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const USER_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("reaction aggregation & toggle logic", () => {
  it("groups reactions by emoji, counts totals, and marks currentUserId", () => {
    const reactions: MessageReactionItem[] = [
      {
        id: "r1",
        message_id: MSG_ID,
        user_id: USER_A,
        emoji: "👍",
        created_at: "2026-12-08T00:00:00Z",
        user: {
          id: USER_A,
          username: "alex",
          display_name: "Alex",
          avatar_url: null,
          created_at: "2026-12-08T00:00:00Z",
        },
      },
      {
        id: "r2",
        message_id: MSG_ID,
        user_id: USER_B,
        emoji: "👍",
        created_at: "2026-12-08T00:00:01Z",
        user: {
          id: USER_B,
          username: "sam",
          display_name: "Sam",
          avatar_url: null,
          created_at: "2026-12-08T00:00:00Z",
        },
      },
      {
        id: "r3",
        message_id: MSG_ID,
        user_id: USER_B,
        emoji: "❤️",
        created_at: "2026-12-08T00:00:02Z",
        user: null,
      },
    ];

    const groups = groupReactions(reactions, USER_A);
    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({
      emoji: "👍",
      count: 2,
      userHasReacted: true,
    });
    expect(groups[0]?.reactors).toHaveLength(2);
    expect(groups[1]).toMatchObject({
      emoji: "❤️",
      count: 1,
      userHasReacted: false,
    });
  });

  it("toggles reaction: removes when existing, inserts when missing", async () => {
    const deleteEqMock = vi.fn().mockResolvedValue({ error: null });
    const deleteMock = vi.fn().mockReturnValue({ eq: deleteEqMock });
    const maybeSingleExisting = vi.fn().mockResolvedValue({
      data: { id: "existing-reaction-id" },
      error: null,
    });

    const mockClientRemove = {
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: { id: USER_A } }, error: null }),
      },
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: maybeSingleExisting,
              }),
            }),
          }),
        }),
        delete: deleteMock,
      }),
    } as unknown as SupabaseClient<Database>;

    const removed = await toggleReaction(mockClientRemove, MSG_ID, "🔥");
    expect(removed).toEqual({
      action: "removed",
      reactionId: "existing-reaction-id",
    });
    expect(deleteEqMock).toHaveBeenCalledWith("id", "existing-reaction-id");

    const insertedRow = {
      id: "new-reaction-id",
      message_id: MSG_ID,
      user_id: USER_A,
      emoji: "🔥",
      created_at: "2026-12-08T00:00:00Z",
    };

    const mockClientAdd = {
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: { id: USER_A } }, error: null }),
      },
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi
                  .fn()
                  .mockResolvedValue({ data: null, error: null }),
              }),
            }),
          }),
        }),
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi
              .fn()
              .mockResolvedValue({ data: insertedRow, error: null }),
          }),
        }),
      }),
    } as unknown as SupabaseClient<Database>;

    const added = await toggleReaction(mockClientAdd, MSG_ID, "🔥");
    expect(added).toEqual({
      action: "added",
      reaction: insertedRow,
    });
  });
});

describe("6-theme token definitions & helpers", () => {
  it("defines all 6 accent themes with complete light and dark palettes", () => {
    expect(CONVERSATION_THEMES.map((t) => t.id)).toEqual([
      "blue",
      "purple",
      "pink",
      "green",
      "orange",
      "red",
    ]);

    for (const theme of CONVERSATION_THEMES) {
      expect(theme.swatch).toMatch(/^#[0-9A-Fa-f]{6}$/);
      for (const mode of [theme.light, theme.dark]) {
        expect(mode.bubbleBg).toMatch(/^#[0-9A-Fa-f]{6}$/);
        expect(mode.bubbleText).toBe("#FFFFFF");
        expect(mode.accent).toMatch(/^#[0-9A-Fa-f]{6}$/);
        expect(mode.accentForeground).toBe("#FFFFFF");
        expect(mode.accentSoft).toContain("rgba(");
        expect(mode.ring).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    }
  });

  it("validates and normalizes unknown themes to default blue", () => {
    expect(isValidConversationTheme("purple")).toBe(true);
    expect(isValidConversationTheme("neon")).toBe(false);
    expect(isValidConversationTheme(null)).toBe(false);

    expect(normalizeConversationTheme("green")).toBe("green");
    expect(normalizeConversationTheme("unknown")).toBe(
      DEFAULT_CONVERSATION_THEME
    );
    expect(getConversationThemeConfig("red").label).toBe("Crimson Coral");
    expect(getConversationThemeConfig(undefined).id).toBe("blue");
  });
});
