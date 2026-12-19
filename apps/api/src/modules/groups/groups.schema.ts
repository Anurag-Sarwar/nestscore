import { z } from "zod";

const currencySchema = z
  .string()
  .trim()
  .length(3, "Currency must be a 3-letter ISO code (e.g. INR, USD)")
  .transform((val) => val.toUpperCase());

export const createGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Group name must be at least 2 characters")
    .max(80, "Group name must be at most 80 characters"),
  maxBudget: z
    .number()
    .int("Max budget must be a whole number")
    .positive("Max budget must be greater than 0")
    .optional(),
  currency: currencySchema.default("INR"),
});

export const updateGroupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Group name must be at least 2 characters")
      .max(80, "Group name must be at most 80 characters")
      .optional(),
    maxBudget: z
      .number()
      .int("Max budget must be a whole number")
      .positive("Max budget must be greater than 0")
      .nullable()
      .optional(),
    currency: currencySchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

export const joinGroupSchema = z.object({
  inviteCode: z
    .string()
    .trim()
    .min(4, "Invite code is required")
    .max(32, "Invite code is too long")
    .transform((val) => val.toUpperCase()),
});

export type CreateGroupInput = z.infer<typeof createGroupSchema>;
export type UpdateGroupInput = z.infer<typeof updateGroupSchema>;
export type JoinGroupInput = z.infer<typeof joinGroupSchema>;