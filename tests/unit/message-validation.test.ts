import { describe, expect, it } from "vitest";
import {
  createGroupSchema,
  updateGroupSchema,
} from "@/lib/validations/conversation.schema";
import { MAX_MEDIA_FILE_SIZE_BYTES } from "@/lib/validations/media.schema";
import {
  messageContentSchema,
  sendMediaMessageSchema,
  sendMessageSchema,
  toggleReactionSchema,
} from "@/lib/validations/message.schema";

const VALID_UUID_1 = "11111111-1111-4111-8111-111111111111";
const VALID_UUID_2 = "22222222-2222-4222-8222-222222222222";

describe("message & reply validation schemas", () => {
  it("trims message content and rejects empty or >5000 char messages", () => {
    const ok = messageContentSchema.safeParse("  Hello Tsika!  ");
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data).toBe("Hello Tsika!");
    }

    expect(messageContentSchema.safeParse("   ").success).toBe(false);
    expect(messageContentSchema.safeParse("x".repeat(5000)).success).toBe(true);
    expect(messageContentSchema.safeParse("x".repeat(5001)).success).toBe(
      false
    );
  });

  it("validates sendMessageSchema with and without replyToMessageId", () => {
    expect(
      sendMessageSchema.safeParse({
        conversationId: VALID_UUID_1,
        content: "Replying here",
        replyToMessageId: VALID_UUID_2,
      }).success
    ).toBe(true);

    expect(
      sendMessageSchema.safeParse({
        conversationId: VALID_UUID_1,
        content: "Standalone message",
        replyToMessageId: null,
      }).success
    ).toBe(true);

    expect(
      sendMessageSchema.safeParse({
        conversationId: "not-a-uuid",
        content: "Hello",
      }).success
    ).toBe(false);

    expect(
      sendMessageSchema.safeParse({
        conversationId: VALID_UUID_1,
        content: "Hello",
        replyToMessageId: "bad-reply-id",
      }).success
    ).toBe(false);
  });

  it("validates sendMediaMessageSchema at the 15 MB boundary", () => {
    expect(
      sendMediaMessageSchema.safeParse({
        conversationId: VALID_UUID_1,
        content: "Look at this photo",
        messageType: "image",
        mediaPath: `${VALID_UUID_1}/${VALID_UUID_2}/photo.png`,
        mediaMimeType: "image/png",
        mediaSizeBytes: MAX_MEDIA_FILE_SIZE_BYTES,
      }).success
    ).toBe(true);

    expect(
      sendMediaMessageSchema.safeParse({
        conversationId: VALID_UUID_1,
        messageType: "video",
        mediaPath: `${VALID_UUID_1}/${VALID_UUID_2}/clip.mp4`,
        mediaMimeType: "video/mp4",
        mediaSizeBytes: MAX_MEDIA_FILE_SIZE_BYTES + 1,
      }).success
    ).toBe(false);
  });

  it("validates toggleReactionSchema", () => {
    expect(
      toggleReactionSchema.safeParse({
        messageId: VALID_UUID_1,
        emoji: "🔥",
      }).success
    ).toBe(true);

    expect(
      toggleReactionSchema.safeParse({
        messageId: VALID_UUID_1,
        emoji: "   ",
      }).success
    ).toBe(false);
  });
});

describe("group conversation validation schemas", () => {
  it("requires non-empty group name and at least one valid member UUID", () => {
    expect(
      createGroupSchema.safeParse({
        name: "Design Team",
        memberIds: [VALID_UUID_1],
      }).success
    ).toBe(true);

    expect(
      createGroupSchema.safeParse({
        name: "Design Team",
        memberIds: [],
      }).success
    ).toBe(false);

    expect(
      updateGroupSchema.safeParse({
        name: "x".repeat(81),
      }).success
    ).toBe(false);
  });
});
