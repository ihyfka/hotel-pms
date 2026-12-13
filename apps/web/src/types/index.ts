export type StaffRole = "frontdesk" | "manager" | "superadmin";

export type AccountStatus =
  | "invited"
  | "pending_activation"
  | "active"
  | "suspended"
  | "deactivated";

export type RoomTierCode = "standard" | "deluxe";
export type HousekeepingStatus = "clean" | "dirty" | "in_progress";
export type OccupancyStatus = "vacant" | "occupied";

export type RoomIssueType = "maintenance" | "housekeeping" | "other";
export type RoomIssueSeverity = "low" | "medium" | "high";
export type RoomIssueStatus = "open" | "resolved" | "cancelled";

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

export type PaymentMethod = "bachs" | "card" | "cash" | "transfer" | "other";
export type PaymentStatus = "pending" | "succeeded" | "failed" | "refunded";

export interface StaffUser {
  id: string;
  hotelId: string;
  workerId: string;
  email: string;
  name: string;
  role: StaffRole;
  status: AccountStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StaffInvite {
  id: string;
  hotelId: string;
  userId: string;
  workerId: string;
  email: string;
  name: string;
  role: StaffRole;
  status: "pending" | "accepted" | "expired" | "revoked";
  invitedBy: string;
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
  inviteToken?: string;
}

export interface RoomTier {
  id: string;
  hotelId: string;
  code: RoomTierCode;
  name: string;
  description: string;
  basePrice: string;
  capacity: number;
  physicalRoomCount: number;
  overbookingAllowance: number;
  amenities: string[];
  createdAt: string;
  updatedAt: string;
}

export interface RoomActiveReservationSummary {
  reservationId: string;
  reservationNumber: string;
  guestName: string;
  status: string;
  checkInDate: string;
  checkOutDate: string;
}

export interface Room {
  id: string;
  hotelId: string;
  roomNumber: string;
  roomTypeId: string;
  roomTypeCode?: RoomTierCode;
  roomTypeName?: string;
  basePrice?: string;
  floor: number;
  housekeeping: HousekeepingStatus;
  occupancy: OccupancyStatus;
  isBlocked: boolean;
  outOfOrder: boolean;
  openIssuesCount: number;
  activeReservation?: RoomActiveReservationSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface TierAvailability {
  roomTypeId: string;
  code: RoomTierCode;
  name: string;
  description: string;
  basePrice: string;
  capacity: number;
  amenities: string[];
  physicalRoomCount: number;
  availableCount: number;
  nights: number;
  totalAmount: string;
}

export interface RoomIssue {
  id: string;
  hotelId: string;
  roomId: string;
  roomNumber?: string;
  type: RoomIssueType;
  severity: RoomIssueSeverity;
  description: string;
  status: RoomIssueStatus;
  reportedBy: string | null;
  reportedByName?: string | null;
  reportedAt: string;
  resolvedBy: string | null;
  resolvedByName?: string | null;
  resolvedAt: string | null;
  resolutionNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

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

export interface RoomAllocation {
  id: string;
  hotelId: string;
  reservationId: string;
  roomId: string;
  roomNumber?: string;
  assignedRangeStart: string;
  assignedRangeEnd: string;
  assignedBy: string | null;
  assignedAt: string;
  releasedAt: string | null;
  releasedBy: string | null;
  notes: string | null;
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

export interface Payment {
  id: string;
  hotelId: string;
  reservationId: string;
  method: PaymentMethod;
  amount: string;
  status: PaymentStatus;
  providerReference: string;
  providerEventId: string | null;
  checkoutUrl: string | null;
  paidAt: string | null;
  recordedBy: string | null;
  notes: string | null;
  createdAt: string;
}

export interface BachsCheckoutSession {
  payment: Payment;
  checkoutUrl: string;
  expiresAt: string;
}

export interface ShiftPaymentBreakdown {
  method: PaymentMethod;
  count: number;
  total: string;
}

export interface ShiftHandoverNote {
  id: string;
  shiftDate: string;
  shiftName: string;
  submittedBy: string;
  submittedByName?: string;
  notes: string;
  createdAt: string;
}

export interface ShiftSummaryReport {
  date: string;
  shiftName: string;
  staffName: string;
  staffWorkerId: string;
  checkInsCompleted: number;
  checkOutsCompleted: number;
  inHouseCount: number;
  pendingArrivalsCount: number;
  pendingDeparturesCount: number;
  openHighSeverityIssuesCount: number;
  shiftPaymentsByMethod: ShiftPaymentBreakdown[];
  shiftTotalCollected: string;
  handoverNotes: ShiftHandoverNote[];
}

export interface ExecutiveReport {
  date: string;
  totalRooms: number;
  occupiedRooms: number;
  occupancyRate: number;
  totalRevenue: string;
  adr: string;
  revPar: string;
  revenueByTier: {
    code: string;
    name: string;
    revenue: string;
    reservationsCount: number;
  }[];
  dailyOccupancyTrend: {
    date: string;
    occupiedRooms: number;
    occupancyRate: number;
    revenue: string;
  }[];
  arrivalsToday: number;
  departuresToday: number;
  noShowsToday: number;
  unresolvedPaymentIssuesCount: number;
}

export interface AuditLogEntry {
  id: string;
  hotelId: string;
  actorId: string | null;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface CheckInOverrideFlags {
  allowDirtyRoom?: boolean;
  allowOutOfOrderRoom?: boolean;
  allowBlockedRoom?: boolean;
  allowUnpaidBalance?: boolean;
  overrideReason?: string;
}
