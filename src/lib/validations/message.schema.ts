import { z } from "zod";

export const messageContentSchema = z
  .string()
  .trim()
  .min(1, "Message cannot be empty.")
  .max(5000, "Message must be 5,000 characters or fewer.");

export const sendMessageSchema = z.object({
  conversationId: z.string().uuid("Invalid conversation ID."),
  content: messageContentSchema,
  replyToMessageId: z.string().uuid("Invalid reply message ID.").nullable().optional(),
});

export const reactionEmojiSchema = z
  .string()
  .trim()
  .min(1, "Emoji is required.")
  .max(16, "Emoji must be 16 characters or fewer.");

export const toggleReactionSchema = z.object({
  messageId: z.string().uuid("Invalid message ID."),
  emoji: reactionEmojiSchema,
});

export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type ToggleReactionInput = z.infer<typeof toggleReactionSchema>;
