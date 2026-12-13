import { z } from "zod";

export const createManualPaymentSchema = z.object({
  reservationId: z.string().uuid("Invalid reservationId"),
  method: z.enum(["card", "cash", "transfer", "other"]),
  amount: z.coerce.number().positive("Payment amount must be greater than zero"),
  providerReference: z.string().trim().max(150).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const bachsCheckoutSchema = z.object({
  reservationId: z.string().uuid("Invalid reservationId"),
});

export const bachsWebhookSchema = z.object({
  event: z.enum(["collection.success", "collection.failed"]),
  eventId: z.string().trim().min(4),
  providerReference: z.string().trim().min(4),
  reservationId: z.string().uuid(),
  amount: z.union([z.number().positive(), z.string()]),
  paidAt: z.string().optional(),
});

export const resolveNoRoomSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("refund"),
    reason: z.string().trim().min(3).max(500),
  }),
  z.object({
    action: z.literal("rebook"),
    newRoomTypeId: z.string().uuid(),
    newCheckInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    newCheckOutDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
]);

export type CreateManualPaymentInput = z.infer<typeof createManualPaymentSchema>;
export type BachsCheckoutInput = z.infer<typeof bachsCheckoutSchema>;
export type BachsWebhookInput = z.infer<typeof bachsWebhookSchema>;
export type ResolveNoRoomInput = z.infer<typeof resolveNoRoomSchema>;
