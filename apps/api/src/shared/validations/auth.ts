import { z } from "zod";

export const staffRoleSchema = z.enum(["frontdesk", "manager", "superadmin"]);
export const accountStatusSchema = z.enum([
  "invited",
  "pending_activation",
  "active",
  "suspended",
  "deactivated",
]);

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(2, "Worker ID or email is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  hotelId: z.string().uuid().optional(),
});

export const createInviteSchema = z.object({
  workerId: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, "Worker ID must be alphanumeric"),
  name: z.string().trim().min(2).max(150),
  email: z.string().trim().email().toLowerCase(),
  role: staffRoleSchema,
});

export const acceptInviteSchema = z.object({
  token: z.string().min(16, "Invalid invite token"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export const refreshSessionSchema = z.object({
  refreshToken: z.string().min(32, "Invalid refresh token"),
});

export const logoutSchema = z.object({
  refreshToken: z.string().optional(),
});

export const updateWorkerSchema = z
  .object({
    role: staffRoleSchema.optional(),
    status: z.enum(["active", "suspended", "deactivated"]).optional(),
  })
  .refine((d) => d.role !== undefined || d.status !== undefined, {
    error: "Provide role or status to update",
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type CreateInviteInput = z.infer<typeof createInviteSchema>;
export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;
export type RefreshSessionInput = z.infer<typeof refreshSessionSchema>;
export type UpdateWorkerInput = z.infer<typeof updateWorkerSchema>;
