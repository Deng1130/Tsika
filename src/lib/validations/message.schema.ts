import { z } from "zod";
import {
  ALLOWED_MEDIA_MIME_TYPES,
  MAX_MEDIA_FILE_SIZE_BYTES,
} from "@/lib/validations/media.schema";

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

export const sendMediaMessageSchema = z.object({
  conversationId: z.string().uuid("Invalid conversation ID."),
  content: z
    .string()
    .trim()
    .max(5000, "Caption must be 5,000 characters or fewer.")
    .nullable()
    .optional(),
  replyToMessageId: z.string().uuid("Invalid reply message ID.").nullable().optional(),
  messageType: z.enum(["image", "video"]),
  mediaPath: z.string().min(1, "Media path is required."),
  mediaMimeType: z.enum(ALLOWED_MEDIA_MIME_TYPES, {
    message: "Unsupported media format.",
  }),
  mediaSizeBytes: z
    .number()
    .int()
    .positive("Invalid file size.")
    .max(
      MAX_MEDIA_FILE_SIZE_BYTES,
      "File is too large. Maximum allowed size is 15 MB."
    ),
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
export type SendMediaMessageInput = z.infer<typeof sendMediaMessageSchema>;
export type ToggleReactionInput = z.infer<typeof toggleReactionSchema>;
