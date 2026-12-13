import {
  StaffUser,
  StaffInvite,
  RoomTier,
  Room,
  RoomIssue,
  Guest,
  Reservation,
  RoomAllocation,
  Payment,
  AuditLogEntry,
} from "../types/index.js";

/**
 * Zero-leak serializer whitelists: ensures passwordHash, tokenHash,
 * webhook secrets, and extraneous PII never leak in API responses.
 */

export function serializeStaffUser(row: any): StaffUser {
  return {
    id: row.id,
    hotelId: row.hotelId,
    workerId: row.workerId,
    email: row.email,
    name: row.name,
    role: row.role,
    status: row.status,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

export function serializeStaffInvite(row: any): StaffInvite {
  return {
    id: row.id,
    hotelId: row.hotelId,
    userId: row.userId,
    workerId: row.workerId,
    email: row.email,
    name: row.name,
    role: row.role,
    status: row.status,
    invitedBy: row.invitedBy,
    expiresAt: toIso(row.expiresAt),
    acceptedAt: row.acceptedAt ? toIso(row.acceptedAt) : null,
    createdAt: toIso(row.createdAt),
  };
}

export function serializeRoomTier(row: any): RoomTier {
  return {
    id: row.id,
    hotelId: row.hotelId,
    code: row.code,
    name: row.name,
    description: row.description ?? "",
    basePrice: formatDbMoney(row.basePrice),
    capacity: Number(row.capacity),
    physicalRoomCount: Number(row.physicalRoomCount),
    overbookingAllowance: Number(row.overbookingAllowance ?? 0),
    amenities: Array.isArray(row.amenities) ? row.amenities : [],
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

export function serializeRoom(row: any): Room {
  return {
    id: row.id,
    hotelId: row.hotelId,
    roomNumber: row.roomNumber,
    roomTypeId: row.roomTypeId,
    roomTypeCode: row.roomTypeCode,
    roomTypeName: row.roomTypeName,
    basePrice: row.basePrice !== undefined ? formatDbMoney(row.basePrice) : undefined,
    floor: Number(row.floor),
    housekeeping: row.housekeeping,
    occupancy: row.occupancy,
    isBlocked: Boolean(row.isBlocked),
    outOfOrder: Boolean(row.outOfOrder),
    openIssuesCount:
      row.openIssuesCount !== undefined ? Number(row.openIssuesCount) : 0,
    activeReservation: row.activeReservation ?? null,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

export function serializeRoomIssue(row: any): RoomIssue {
  return {
    id: row.id,
    hotelId: row.hotelId,
    roomId: row.roomId,
    roomNumber: row.roomNumber,
    type: row.type,
    severity: row.severity,
    description: row.description,
    status: row.status,
    reportedBy: row.reportedBy ?? null,
    reportedByName: row.reportedByName ?? null,
    reportedAt: toIso(row.reportedAt),
    resolvedBy: row.resolvedBy ?? null,
    resolvedByName: row.resolvedByName ?? null,
    resolvedAt: row.resolvedAt ? toIso(row.resolvedAt) : null,
    resolutionNotes: row.resolutionNotes ?? null,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

export function serializeGuest(row: any): Guest {
  return {
    id: row.id,
    hotelId: row.hotelId,
    name: row.name,
    email: row.email ?? null,
    phone: row.phone ?? null,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

export function serializeReservation(row: any): Reservation {
  return {
    id: row.id,
    hotelId: row.hotelId,
    reservationNumber: row.reservationNumber,
    roomTypeId: row.roomTypeId,
    roomTypeCode: row.roomTypeCode,
    roomTypeName: row.roomTypeName,
    guestId: row.guestId,
    guestName: row.guestName,
    guestEmail: row.guestEmail ?? null,
    guestPhone: row.guestPhone ?? null,
    checkInDate: toDateOnly(row.checkInDate),
    checkOutDate: toDateOnly(row.checkOutDate),
    source: row.source,
    totalAmount: formatDbMoney(row.totalAmount),
    amountPaid: formatDbMoney(row.amountPaid),
    balanceDue: formatDbMoney(row.balanceDue),
    status: row.status,
    expiresAt: row.expiresAt ? toIso(row.expiresAt) : null,
    rescheduledFromId: row.rescheduledFromId ?? null,
    rescheduledToId: row.rescheduledToId ?? null,
    specialRequests: row.specialRequests ?? null,
    activeAllocation: row.activeAllocation ?? null,
    confirmedAt: row.confirmedAt ? toIso(row.confirmedAt) : null,
    checkedInAt: row.checkedInAt ? toIso(row.checkedInAt) : null,
    checkedOutAt: row.checkedOutAt ? toIso(row.checkedOutAt) : null,
    cancelledAt: row.cancelledAt ? toIso(row.cancelledAt) : null,
    cancellationReason: row.cancellationReason ?? null,
    noShowAt: row.noShowAt ? toIso(row.noShowAt) : null,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

export function serializeAllocation(row: any): RoomAllocation {
  return {
    id: row.id,
    hotelId: row.hotelId,
    reservationId: row.reservationId,
    roomId: row.roomId,
    roomNumber: row.roomNumber,
    assignedRangeStart: toIso(row.assignedRangeStart),
    assignedRangeEnd: toIso(row.assignedRangeEnd),
    assignedBy: row.assignedBy ?? null,
    assignedAt: toIso(row.assignedAt),
    releasedAt: row.releasedAt ? toIso(row.releasedAt) : null,
    releasedBy: row.releasedBy ?? null,
    notes: row.notes ?? null,
  };
}

export function serializePayment(row: any): Payment {
  return {
    id: row.id,
    hotelId: row.hotelId,
    reservationId: row.reservationId,
    method: row.method,
    amount: formatDbMoney(row.amount),
    status: row.status,
    providerReference: row.providerReference,
    providerEventId: row.providerEventId ?? null,
    checkoutUrl: row.checkoutUrl ?? null,
    paidAt: row.paidAt ? toIso(row.paidAt) : null,
    recordedBy: row.recordedBy ?? null,
    notes: row.notes ?? null,
    createdAt: toIso(row.createdAt),
  };
}

export function serializeAuditLog(row: any): AuditLogEntry {
  return {
    id: row.id,
    hotelId: row.hotelId,
    actorId: row.actorId ?? null,
    actorRole: row.actorRole,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    metadata: row.metadata ?? {},
    createdAt: toIso(row.createdAt),
  };
}

function toIso(val: Date | string): string {
  if (val instanceof Date) return val.toISOString();
  return new Date(val).toISOString();
}

function toDateOnly(val: Date | string): string {
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

function formatDbMoney(val: string | number): string {
  const n = typeof val === "number" ? val : Number(val);
  return Number.isFinite(n) ? n.toFixed(2) : "0.00";
}
