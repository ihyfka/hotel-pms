import type { RoomAllocation } from "./allocations.js";
import type { RoomTierCode } from "./rooms.js";

export type ReservationSource = "walk_in" | "website" | "ota";

export type ReservationStatus =
  | "pending_payment"
  | "confirmed"
  | "checked_in"
  | "checked_out"
  | "cancelled"
  | "no_show"
  | "expired"
  | "payment_received_no_room";

export interface Guest {
  id: string;
  hotelId: string;
  name: string;
  email: string | null;
  phone: string | null;
  createdAt: string;
  updatedAt: string;
  stayCount?: number;
}

export interface Reservation {
  id: string;
  hotelId: string;
  reservationNumber: string;
  roomTypeId: string;
  roomTypeCode?: RoomTierCode;
  roomTypeName?: string;
  guestId: string;
  guestName?: string;
  guestEmail?: string | null;
  guestPhone?: string | null;
  checkInDate: string;
  checkOutDate: string;
  source: ReservationSource;
  totalAmount: string;
  amountPaid: string;
  balanceDue: string;
  status: ReservationStatus;
  expiresAt: string | null;
  rescheduledFromId: string | null;
  rescheduledToId: string | null;
  specialRequests: string | null;
  activeAllocation?: RoomAllocation | null;
  confirmedAt: string | null;
  checkedInAt: string | null;
  checkedOutAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  noShowAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CheckInOverrideFlags {
  allowDirtyRoom?: boolean;
  allowOutOfOrderRoom?: boolean;
  allowBlockedRoom?: boolean;
  allowUnpaidBalance?: boolean;
  overrideReason?: string;
}
