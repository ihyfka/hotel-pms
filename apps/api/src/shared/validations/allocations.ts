import { z } from "zod";

export const createAllocationSchema = z.object({
  reservationId: z.string().uuid("Invalid reservationId"),
  roomId: z.string().uuid("Invalid roomId"),
  notes: z.string().trim().max(500).optional(),
});

export const reassignAllocationSchema = z.object({
  reservationId: z.string().uuid("Invalid reservationId"),
  newRoomId: z.string().uuid("Invalid newRoomId"),
  notes: z.string().trim().max(500).optional(),
});

export type CreateAllocationInput = z.infer<typeof createAllocationSchema>;
export type ReassignAllocationInput = z.infer<typeof reassignAllocationSchema>;
