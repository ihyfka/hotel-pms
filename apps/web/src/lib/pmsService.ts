import { api } from "./api";
import type {
  AuditLogEntry,
  BachsCheckoutSession,
  CheckInOverrideFlags,
  ExecutiveReport,
  Guest,
  HousekeepingStatus,
  Payment,
  PaymentMethod,
  Reservation,
  Room,
  RoomIssue,
  RoomIssueSeverity,
  RoomIssueStatus,
  RoomIssueType,
  RoomTier,
  ShiftHandoverNote,
  ShiftSummaryReport,
  StaffInvite,
  StaffRole,
  StaffUser,
  TierAvailability,
} from "@/types";

export const pmsService = {
  // auth and workers
  async login(identifier: string, password: string): Promise<StaffUser> {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || "Login failed");
    return data.data.user;
  },

  async logout(): Promise<void> {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (!response.ok) throw new Error("Could not revoke the server session");
  },

  async getMe(): Promise<StaffUser | null> {
    const res = await fetch("/api/auth/me");
    if (!res.ok) return null;
    const data = await res.json();
    return data?.data?.user ?? null;
  },

  async previewInvite(token: string): Promise<StaffInvite> {
    return api.get<StaffInvite>(`/auth/invites/${encodeURIComponent(token)}`);
  },

  async acceptInvite(token: string, password: string): Promise<StaffUser> {
    const res = await api.post<{ user: StaffUser }>("/auth/accept-invite", {
      token,
      password,
    });
    return res.user;
  },

  async listWorkers(): Promise<{
    workers: StaffUser[];
    invites: StaffInvite[];
  }> {
    return api.get<{ workers: StaffUser[]; invites: StaffInvite[] }>(
      "/auth/workers",
    );
  },

  async createInvite(input: {
    workerId: string;
    name: string;
    email: string;
    role: StaffRole;
  }) {
    return api.post<{
      invite: StaffInvite;
      inviteToken: string;
      invitePath: string;
    }>("/auth/invites", input);
  },

  async updateWorker(
    userId: string,
    patch: {
      role?: StaffRole;
      status?: "active" | "suspended" | "deactivated";
    },
  ): Promise<StaffUser> {
    return api.patch<StaffUser>(`/auth/workers/${userId}`, patch);
  },

  // tiers, availability & rooms
  async getTiers(): Promise<RoomTier[]> {
    return api.get<RoomTier[]>("/rooms/tiers");
  },

  async updateTier(
    tierId: string,
    patch: {
      name?: string;
      description?: string;
      basePrice?: number;
      amenities?: string[];
    },
  ): Promise<RoomTier> {
    return api.patch<RoomTier>(`/rooms/tiers/${tierId}`, patch);
  },

  async checkAvailability(
    checkInDate: string,
    checkOutDate: string,
  ): Promise<TierAvailability[]> {
    return api.get<TierAvailability[]>("/rooms/availability", {
      params: { checkInDate, checkOutDate },
    });
  },

  async listRooms(): Promise<Room[]> {
    return api.get<Room[]>("/rooms");
  },

  async updateHousekeeping(
    roomId: string,
    housekeeping: HousekeepingStatus,
  ): Promise<Room> {
    return api.patch<Room>(`/rooms/${roomId}/housekeeping`, { housekeeping });
  },

  async updateBlock(
    roomId: string,
    isBlocked: boolean,
    reason?: string,
  ): Promise<Room> {
    return api.patch<Room>(`/rooms/${roomId}/block`, { isBlocked, reason });
  },

  // room issues
  async listIssues(): Promise<RoomIssue[]> {
    return api.get<RoomIssue[]>("/room-issues");
  },

  async createIssue(input: {
    roomId: string;
    type: RoomIssueType;
    severity: RoomIssueSeverity;
    description: string;
  }): Promise<RoomIssue> {
    return api.post<RoomIssue>("/room-issues", input);
  },

  async resolveIssue(
    issueId: string,
    status: Extract<RoomIssueStatus, "resolved" | "cancelled">,
    resolutionNotes?: string,
  ): Promise<RoomIssue> {
    return api.patch<RoomIssue>(`/room-issues/${issueId}/resolve`, {
      status,
      resolutionNotes,
    });
  },

  // guest portal
  async createGuestBooking(input: {
    roomTypeId: string;
    checkInDate: string;
    checkOutDate: string;
    guestName: string;
    guestEmail?: string;
    guestPhone?: string;
    specialRequests?: string;
  }): Promise<{ reservation: Reservation; checkout: BachsCheckoutSession }> {
    return api.post("/reservations/guest", input);
  },

  async lookupGuestBooking(
    reservationNumber: string,
    contact: string,
  ): Promise<Reservation> {
    return api.get<Reservation>("/reservations/guest/lookup", {
      params: { reservationNumber, contact },
    });
  },

  async guestCancelBooking(
    reservationNumber: string,
    contact: string,
    reason?: string,
  ): Promise<Reservation> {
    return api.post<Reservation>("/reservations/guest/cancel", {
      reservationNumber,
      contact,
      reason,
    });
  },

  async guestRescheduleBooking(input: {
    reservationNumber: string;
    contact: string;
    newCheckInDate: string;
    newCheckOutDate: string;
    newRoomTypeId?: string;
  }) {
    return api.post<{ original: Reservation; replacement: Reservation }>(
      "/reservations/guest/reschedule",
      input,
    );
  },

  // staff reservations, guests, allocations & payments
  async listReservations(): Promise<Reservation[]> {
    const res = await api.get<{ data: Reservation[] }>("/reservations", {
      params: { limit: 100 },
    });
    return res.data ?? [];
  },

  async listGuests(): Promise<Guest[]> {
    return api.get<Guest[]>("/guests");
  },

  async getGuestHistory(guestId: string) {
    return api.get<{ guest: Guest; reservations: Reservation[] }>(
      `/guests/${guestId}`,
    );
  },

  async createWalkIn(input: {
    roomTypeId: string;
    roomId?: string;
    checkInDate: string;
    checkOutDate: string;
    guestName: string;
    guestEmail?: string;
    guestPhone?: string;
    paymentMethod: Exclude<PaymentMethod, "bachs">;
    amountPaid?: number;
    specialRequests?: string;
  }): Promise<Reservation> {
    return api.post<Reservation>("/reservations/walk-in", input);
  },

  async allocateRoom(
    reservationId: string,
    roomId: string,
    isReassign: boolean,
  ): Promise<Reservation> {
    if (isReassign) {
      await api.post("/allocations/reassign", {
        reservationId,
        newRoomId: roomId,
      });
    } else {
      await api.post("/allocations", { reservationId, roomId });
    }
    return api.get<Reservation>(`/reservations/${reservationId}`);
  },

  async checkIn(
    reservationId: string,
    opts?: { roomId?: string; overrides?: CheckInOverrideFlags },
  ): Promise<Reservation> {
    return api.post<Reservation>(
      `/reservations/${reservationId}/check-in`,
      opts ?? {},
    );
  },

  async checkOut(reservationId: string): Promise<Reservation> {
    return api.post<Reservation>(`/reservations/${reservationId}/check-out`);
  },

  async cancelReservation(
    reservationId: string,
    reason?: string,
  ): Promise<Reservation> {
    return api.post<Reservation>(`/reservations/${reservationId}/cancel`, {
      reason,
    });
  },

  async markNoShow(reservationId: string): Promise<Reservation> {
    return api.post<Reservation>(`/reservations/${reservationId}/no-show`);
  },

  async processNoShows(): Promise<{ processedCount: number }> {
    return api.post<{ processedCount: number }>(
      "/reservations/process-no-shows",
    );
  },

  async rescheduleReservation(
    reservationId: string,
    input: {
      newCheckInDate: string;
      newCheckOutDate: string;
      newRoomTypeId?: string;
    },
  ) {
    return api.post<{ original: Reservation; replacement: Reservation }>(
      `/reservations/${reservationId}/reschedule`,
      input,
    );
  },

  async listPaymentsByReservation(reservationId: string): Promise<Payment[]> {
    return api.get<Payment[]>(`/payments/reservation/${reservationId}`);
  },

  async recordManualPayment(input: {
    reservationId: string;
    method: Exclude<PaymentMethod, "bachs">;
    amount: number;
    notes?: string;
  }): Promise<Reservation> {
    const res = await api.post<{ payment: Payment; reservation: Reservation }>(
      "/payments/manual",
      input,
    );
    return res.reservation;
  },

  async resolveNoRoom(
    reservationId: string,
    input:
      | { action: "refund"; reason: string }
      | {
          action: "rebook";
          newRoomTypeId: string;
          newCheckInDate: string;
          newCheckOutDate: string;
        },
  ): Promise<Reservation> {
    return api.post<Reservation>(
      `/payments/resolve-no-room/${reservationId}`,
      input,
    );
  },

  // reports & audit
  async getShiftSummary(
    date?: string,
    shiftName?: string,
  ): Promise<ShiftSummaryReport> {
    return api.get<ShiftSummaryReport>("/reports/shift-summary", {
      params: { date, shiftName },
    });
  },

  async addHandoverNote(
    notes: string,
    shiftName: string,
  ): Promise<ShiftHandoverNote> {
    return api.post<ShiftHandoverNote>("/reports/shift-summary/notes", {
      notes,
      shiftName,
    });
  },

  async getExecutiveReport(date?: string): Promise<ExecutiveReport> {
    return api.get<ExecutiveReport>("/reports/executive", { params: { date } });
  },

  async listAuditLogs(): Promise<AuditLogEntry[]> {
    const res = await api.get<{ data: AuditLogEntry[] }>("/audit");
    return res.data ?? [];
  },
};
