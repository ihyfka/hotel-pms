import { z } from "zod";

export const queryAuditLogsSchema = z.object({
  entityType: z.string().trim().optional(),
  action: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export type QueryAuditLogsInput = z.infer<typeof queryAuditLogsSchema>;
