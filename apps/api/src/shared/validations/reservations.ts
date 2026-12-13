import { z } from "zod";

export const reservationStatusSchema = z.enum([
  "pending_payment",
  "confirmed",
  "checked_in",
  "checked_out",
  "cancelled",
  "no_show",
  "expired",
  "payment_received_no_room",
]);

export const reservationSourceSchema = z.enum(["walk_in", "website", "ota"]);

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const guestBookingSchema = z
  .object({
    roomTypeId: z.string().uuid("Invalid roomTypeId"),
    checkInDate: z.string().regex(dateRegex, "checkInDate must be YYYY-MM-DD"),
    checkOutDate: z.string().regex(dateRegex, "checkOutDate must be YYYY-MM-DD"),
    guestName: z.string().trim().min(2, "Guest name is required").max(150),
    guestEmail: z.string().trim().email("Valid email required").optional().or(z.literal("")),
    guestPhone: z.string().trim().min(6).max(40).optional().or(z.literal("")),
    specialRequests: z.string().trim().max(500).optional(),
  })
  .refine((d) => d.checkOutDate > d.checkInDate, {
    error: "checkOutDate must be after checkInDate",
    path: ["checkOutDate"],
  })
  .refine((d) => Boolean(d.guestEmail) || Boolean(d.guestPhone), {
    error: "Either guestEmail or guestPhone is required",
    path: ["guestEmail"],
  });

export const guestLookupSchema = z.object({
  reservationNumber: z.string().trim().min(3),
  contact: z.string().trim().min(3),
});

export const guestRescheduleSchema = z
  .object({
    reservationNumber: z.string().trim().min(3),
    contact: z.string().trim().min(3),
    newCheckInDate: z.string().regex(dateRegex),
    newCheckOutDate: z.string().regex(dateRegex),
    newRoomTypeId: z.string().uuid().optional(),
  })
  .refine((d) => d.newCheckOutDate > d.newCheckInDate, {
    error: "newCheckOutDate must be after newCheckInDate",
    path: ["newCheckOutDate"],
  });

export const walkInReservationSchema = z
  .object({
    roomTypeId: z.string().uuid("Invalid roomTypeId"),
    roomId: z.string().uuid("Invalid roomId").optional(),
    checkInDate: z.string().regex(dateRegex),
    checkOutDate: z.string().regex(dateRegex),
    guestName: z.string().trim().min(2).max(150),
    guestEmail: z.string().trim().email().optional().or(z.literal("")),
    guestPhone: z.string().trim().min(6).max(40).optional().or(z.literal("")),
    paymentMethod: z.enum(["card", "cash", "transfer", "other"]).default("cash"),
    amountPaid: z.coerce.number().nonnegative().optional(),
    specialRequests: z.string().trim().max(500).optional(),
  })
  .refine((d) => d.checkOutDate > d.checkInDate, {
    error: "checkOutDate must be after checkInDate",
    path: ["checkOutDate"],
  })
  .refine((d) => Boolean(d.guestEmail) || Boolean(d.guestPhone), {
    error: "Either guestEmail or guestPhone is required",
    path: ["guestEmail"],
  });

export const checkInSchema = z.object({
  roomId: z.string().uuid().optional(),
  overrides: z
    .object({
      allowDirtyRoom: z.boolean().optional(),
      allowOutOfOrderRoom: z.boolean().optional(),
      allowBlockedRoom: z.boolean().optional(),
      allowUnpaidBalance: z.boolean().optional(),
      overrideReason: z.string().trim().min(5).max(500).optional(),
    })
    .optional(),
});

export const cancelReservationSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export const staffRescheduleSchema = z
  .object({
    newCheckInDate: z.string().regex(dateRegex),
    newCheckOutDate: z.string().regex(dateRegex),
    newRoomTypeId: z.string().uuid().optional(),
  })
  .refine((d) => d.newCheckOutDate > d.newCheckInDate, {
    error: "newCheckOutDate must be after newCheckInDate",
    path: ["newCheckOutDate"],
  });

export const queryReservationsSchema = z.object({
  status: reservationStatusSchema.optional(),
  roomTypeId: z.string().uuid().optional(),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export type GuestBookingInput = z.infer<typeof guestBookingSchema>;
export type GuestLookupInput = z.infer<typeof guestLookupSchema>;
export type GuestRescheduleInput = z.infer<typeof guestRescheduleSchema>;
export type WalkInReservationInput = z.infer<typeof walkInReservationSchema>;
export type CheckInInput = z.infer<typeof checkInSchema>;
export type CancelReservationInput = z.infer<typeof cancelReservationSchema>;
export type StaffRescheduleInput = z.infer<typeof staffRescheduleSchema>;
export type QueryReservationsInput = z.infer<typeof queryReservationsSchema>;
