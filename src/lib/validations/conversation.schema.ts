import { z } from "zod";

export const groupNameSchema = z
  .string()
  .trim()
  .min(1, "Group name is required.")
  .max(80, "Group name must be 80 characters or fewer.");

export const createGroupSchema = z.object({
  name: groupNameSchema,
  memberIds: z
    .array(z.string().uuid("Invalid user ID."))
    .min(1, "Select at least one participant."),
});

export const updateGroupSchema = z.object({
  name: groupNameSchema,
});

export const memberRoleSchema = z.enum(["owner", "admin", "member"]);

export type CreateGroupInput = z.infer<typeof createGroupSchema>;
export type UpdateGroupInput = z.infer<typeof updateGroupSchema>;
