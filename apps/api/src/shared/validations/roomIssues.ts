import { z } from "zod";

export const roomIssueTypeSchema = z.enum(["maintenance", "housekeeping", "other"]);
export const roomIssueSeveritySchema = z.enum(["low", "medium", "high"]);
export const roomIssueStatusSchema = z.enum(["open", "resolved", "cancelled"]);

export const createRoomIssueSchema = z.object({
  roomId: z.string().uuid("Invalid roomId"),
  type: roomIssueTypeSchema,
  severity: roomIssueSeveritySchema,
  description: z.string().trim().min(3, "Description is required").max(1000),
});

export const resolveRoomIssueSchema = z.object({
  status: z.enum(["resolved", "cancelled"]).default("resolved"),
  resolutionNotes: z.string().trim().max(1000).optional(),
});

export const queryRoomIssuesSchema = z.object({
  roomId: z.string().uuid().optional(),
  status: roomIssueStatusSchema.optional(),
  severity: roomIssueSeveritySchema.optional(),
  type: roomIssueTypeSchema.optional(),
});

export type CreateRoomIssueInput = z.infer<typeof createRoomIssueSchema>;
export type ResolveRoomIssueInput = z.infer<typeof resolveRoomIssueSchema>;
export type QueryRoomIssuesInput = z.infer<typeof queryRoomIssuesSchema>;
