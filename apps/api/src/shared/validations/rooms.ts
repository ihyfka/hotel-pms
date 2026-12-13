import { z } from "zod";

export const roomTierCodeSchema = z.enum(["standard", "deluxe"]);
export const housekeepingStatusSchema = z.enum(["clean", "dirty", "in_progress"]);
export const occupancyStatusSchema = z.enum(["vacant", "occupied"]);

export const updateRoomTierSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().max(500).optional(),
    basePrice: z.coerce.number().positive("basePrice must be greater than zero").optional(),
    amenities: z.array(z.string().trim().min(1)).optional(),
  })
  .refine(
    (d) =>
      d.name !== undefined ||
      d.description !== undefined ||
      d.basePrice !== undefined ||
      d.amenities !== undefined,
    { error: "At least one tier field must be provided" },
  );

export const updateRoomHousekeepingSchema = z.object({
  housekeeping: housekeepingStatusSchema,
});

export const updateRoomBlockSchema = z.object({
  isBlocked: z.boolean(),
  reason: z.string().trim().max(255).optional(),
});

export const queryRoomsSchema = z.object({
  floor: z.coerce.number().int().min(1).max(10).optional(),
  roomTypeId: z.string().uuid().optional(),
  occupancy: occupancyStatusSchema.optional(),
  housekeeping: housekeepingStatusSchema.optional(),
  isBlocked: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  outOfOrder: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  search: z.string().trim().optional(),
});

export const queryAvailabilitySchema = z
  .object({
    checkInDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "checkInDate must be YYYY-MM-DD"),
    checkOutDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "checkOutDate must be YYYY-MM-DD"),
  })
  .refine((d) => d.checkOutDate > d.checkInDate, {
    error: "checkOutDate must be after checkInDate",
    path: ["checkOutDate"],
  });

export type UpdateRoomTierInput = z.infer<typeof updateRoomTierSchema>;
export type UpdateRoomHousekeepingInput = z.infer<typeof updateRoomHousekeepingSchema>;
export type UpdateRoomBlockInput = z.infer<typeof updateRoomBlockSchema>;
export type QueryRoomsInput = z.infer<typeof queryRoomsSchema>;
export type QueryAvailabilityInput = z.infer<typeof queryAvailabilitySchema>;
