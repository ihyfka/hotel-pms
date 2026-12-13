import crypto from "node:crypto";
import pg from "pg";
import { withTransaction } from "../../config/database.js";
import { env } from "../../config/env.js";
import { AppError } from "../../shared/errors/AppError.js";
import { ErrorCodes } from "../../shared/errors/errorCodes.js";
import {
  compareMoney,
  formatMoney,
  multiplyMoney,
  subtractMoney,
} from "../../shared/utils/money.js";
import { buildPaginatedResponse } from "../../shared/utils/pagination.js";
import { auditService } from "../audit/audit.service.js";
import { roomsRepository } from "../rooms/rooms.repository.js";
import { roomsService } from "../rooms/rooms.service.js";
import { allocationsRepository } from "../allocations/allocations.repository.js";
import { allocationsService } from "../allocations/allocations.service.js";
import {
  reservationsRepository,
  ReservationsRepository,
} from "./reservations.repository.js";
import type {
  BachsCheckoutSession,
  Reservation,
  ReservationStatus,
  StaffRole,
} from "../../shared/types/index.js";
import type {
  CheckInInput,
  GuestBookingInput,
  GuestRescheduleInput,
  QueryReservationsInput,
  StaffRescheduleInput,
  WalkInReservationInput,
} from "../../shared/validations/index.js";
import { serializePayment } from "../../shared/utils/serialize.js";

const ALLOWED_TRANSITIONS: Record<ReservationStatus, ReservationStatus[]> = {
  pending_payment: [
    "confirmed",
    "expired",
    "cancelled",
    "payment_received_no_room",
  ],
  confirmed: ["checked_in", "cancelled", "no_show"],
  checked_in: ["checked_out"],
  checked_out: [],
  cancelled: [],
  no_show: [],
  expired: [],
  payment_received_no_room: ["confirmed", "cancelled"],
};

export function assertReservationTransition(
  current: ReservationStatus,
  next: ReservationStatus,
): void {
  if (!ALLOWED_TRANSITIONS[current].includes(next)) {
    throw AppError.conflict(
      `Invalid reservation transition from '${current}' to '${next}'`,
      ErrorCodes.INVALID_STATUS_TRANSITION,
    );
  }
}

function generateReservationNumber(): string {
  const token = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `RSV-${token}`;
}

function calcNights(checkInDate: string, checkOutDate: string): number {
  const dIn = new Date(`${checkInDate}T00:00:00Z`);
  const dOut = new Date(`${checkOutDate}T00:00:00Z`);
  if (isNaN(dIn.getTime()) || isNaN(dOut.getTime()) || dOut <= dIn) {
    throw AppError.badRequest(
      "checkOutDate must be after checkInDate",
      ErrorCodes.INVALID_DATE_RANGE,
    );
  }
  return Math.round((dOut.getTime() - dIn.getTime()) / (1000 * 60 * 60 * 24));
}

export class ReservationsService {
  constructor(
    private readonly repo: ReservationsRepository = reservationsRepository,
  ) {}

  async createGuestBooking(
    hotelId: string,
    input: GuestBookingInput,
  ): Promise<{ reservation: Reservation; checkout: BachsCheckoutSession }> {
    const nights = calcNights(input.checkInDate, input.checkOutDate);

    return withTransaction(async (client) => {
      const tier = await roomsRepository.findTierById(
        hotelId,
        input.roomTypeId,
        client,
      );
      if (!tier) {
        throw AppError.notFound(
          `Room tier ${input.roomTypeId} not found`,
          ErrorCodes.ROOM_TYPE_NOT_FOUND,
        );
      }

      const available = await roomsService.isTierAvailable(
        hotelId,
        input.roomTypeId,
        input.checkInDate,
        input.checkOutDate,
        client,
      );
      if (!available) {
        throw AppError.conflict(
          `No ${tier.name} rooms available for ${input.checkInDate} to ${input.checkOutDate}`,
          ErrorCodes.ROOM_TYPE_UNAVAILABLE,
        );
      }

      const guest = await this.repo.findOrCreateGuest(
        hotelId,
        {
          name: input.guestName,
          email: input.guestEmail || undefined,
          phone: input.guestPhone || undefined,
        },
        client,
      );

      const totalAmount = multiplyMoney(tier.basePrice, nights);
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      const reservation = await this.repo.create(
        {
          hotelId,
          reservationNumber: generateReservationNumber(),
          roomTypeId: tier.id,
          guestId: guest.id,
          checkInDate: input.checkInDate,
          checkOutDate: input.checkOutDate,
          source: "website",
          totalAmount,
          amountPaid: "0.00",
          balanceDue: totalAmount,
          status: "pending_payment",
          expiresAt,
          specialRequests: input.specialRequests,
        },
        client,
      );

      // initiate Bachs 15-minute checkout session
      const providerRef = `BACHS-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
      const checkoutUrl = `${env.BACHS_CHECKOUT_BASE_URL}/${providerRef}`;
      const payRes = await client.query(
        `INSERT INTO payments (
          "hotelId", "reservationId", method, amount, status, "providerReference", "checkoutUrl"
        )
        VALUES ($1, $2, 'bachs', $3, 'pending', $4, $5)
        RETURNING *`,
        [hotelId, reservation.id, totalAmount, providerRef, checkoutUrl],
      );

      await auditService.log(
        {
          hotelId,
          actorId: null,
          actorRole: "guest",
          action: "reservation.guest_hold_created",
          entityType: "reservation",
          entityId: reservation.id,
          metadata: {
            reservationNumber: reservation.reservationNumber,
            tier: tier.code,
            totalAmount,
          },
        },
        client,
      );

      return {
        reservation,
        checkout: {
          payment: serializePayment(payRes.rows[0]),
          checkoutUrl,
          expiresAt: expiresAt.toISOString(),
        },
      };
    });
  }

  async lookupGuestBooking(
    hotelId: string,
    reservationNumber: string,
    contact: string,
  ): Promise<Reservation> {
    const reservation = await this.repo.findByNumberAndContact(
      hotelId,
      reservationNumber,
      contact,
    );
    if (!reservation) {
      throw AppError.notFound(
        "No matching reservation found for that reference and contact",
        ErrorCodes.RESERVATION_NOT_FOUND,
      );
    }
    return reservation;
  }

  async guestCancelBooking(
    hotelId: string,
    reservationNumber: string,
    contact: string,
    reason?: string,
  ): Promise<Reservation> {
    const found = await this.lookupGuestBooking(
      hotelId,
      reservationNumber,
      contact,
    );
    return this.cancelReservation(
      hotelId,
      found.id,
      reason || "Cancelled by guest",
      { id: null, role: "guest" },
    );
  }

  async guestRescheduleBooking(
    hotelId: string,
    input: GuestRescheduleInput,
  ): Promise<{ original: Reservation; replacement: Reservation }> {
    const found = await this.lookupGuestBooking(
      hotelId,
      input.reservationNumber,
      input.contact,
    );
    return this.rescheduleReservation(
      hotelId,
      found.id,
      {
        newCheckInDate: input.newCheckInDate,
        newCheckOutDate: input.newCheckOutDate,
        newRoomTypeId: input.newRoomTypeId,
      },
      { id: null, role: "guest" },
    );
  }

  async createWalkIn(
    hotelId: string,
    input: WalkInReservationInput,
    actor: { id: string; role: StaffRole },
  ): Promise<Reservation> {
    const nights = calcNights(input.checkInDate, input.checkOutDate);

    return withTransaction(async (client) => {
      const tier = await roomsRepository.findTierById(
        hotelId,
        input.roomTypeId,
        client,
      );
      if (!tier) {
        throw AppError.notFound(
          `Room tier ${input.roomTypeId} not found`,
          ErrorCodes.ROOM_TYPE_NOT_FOUND,
        );
      }

      const available = await roomsService.isTierAvailable(
        hotelId,
        input.roomTypeId,
        input.checkInDate,
        input.checkOutDate,
        client,
      );
      if (!available) {
        throw AppError.conflict(
          `No ${tier.name} rooms available for the selected dates`,
          ErrorCodes.ROOM_TYPE_UNAVAILABLE,
        );
      }

      const guest = await this.repo.findOrCreateGuest(
        hotelId,
        {
          name: input.guestName,
          email: input.guestEmail || undefined,
          phone: input.guestPhone || undefined,
        },
        client,
      );

      const totalAmount = multiplyMoney(tier.basePrice, nights);
      const paidStr = input.amountPaid ? formatMoney(input.amountPaid) : "0.00";
      if (compareMoney(paidStr, totalAmount) > 0) {
        throw AppError.badRequest(
          "Walk-in payment cannot exceed totalAmount",
          ErrorCodes.INVALID_PAYMENT_AMOUNT,
        );
      }

      const balanceDue = subtractMoney(totalAmount, paidStr);

      let reservation = await this.repo.create(
        {
          hotelId,
          reservationNumber: generateReservationNumber(),
          roomTypeId: tier.id,
          guestId: guest.id,
          checkInDate: input.checkInDate,
          checkOutDate: input.checkOutDate,
          source: "walk_in",
          totalAmount,
          amountPaid: paidStr,
          balanceDue,
          status: "confirmed",
          expiresAt: null,
          specialRequests: input.specialRequests,
          createdBy: actor.id,
        },
        client,
      );

      if (compareMoney(paidStr, "0.00") > 0) {
        await client.query(
          `INSERT INTO payments (
            "hotelId", "reservationId", method, amount, status, "providerReference", "paidAt", "recordedBy"
          )
          VALUES ($1, $2, $3, $4, 'succeeded', $5, NOW(), $6)`,
          [
            hotelId,
            reservation.id,
            input.paymentMethod,
            paidStr,
            `MAN-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
            actor.id,
          ],
        );
      }

      if (input.roomId) {
        await allocationsService.allocateRoom(
          hotelId,
          { reservationId: reservation.id, roomId: input.roomId },
          actor,
          client,
        );
        reservation = (await this.repo.findByIdRaw(
          hotelId,
          reservation.id,
          client,
        ))!;
      }

      await auditService.log(
        {
          hotelId,
          actorId: actor.id,
          actorRole: actor.role,
          action: "reservation.walk_in_created",
          entityType: "reservation",
          entityId: reservation.id,
          metadata: {
            reservationNumber: reservation.reservationNumber,
            totalAmount,
            amountPaid: paidStr,
          },
        },
        client,
      );

      return reservation;
    });
  }

  async listReservations(hotelId: string, filters: QueryReservationsInput) {
    const { items, total } = await this.repo.findAll(hotelId, filters);
    return buildPaginatedResponse(items, total, filters.page, filters.limit);
  }

  async getReservation(hotelId: string, id: string): Promise<Reservation> {
    const res = await this.repo.findById(hotelId, id);
    if (!res) {
      throw AppError.notFound(
        `Reservation ${id} not found`,
        ErrorCodes.RESERVATION_NOT_FOUND,
      );
    }
    return res;
  }

  async listGuests(hotelId: string) {
    return this.repo.listGuests(hotelId);
  }

  async getGuest(hotelId: string, guestId: string) {
    const result = await this.repo.getGuestWithHistory(hotelId, guestId);
    if (!result) {
      throw AppError.notFound(
        `Guest ${guestId} not found`,
        ErrorCodes.GUEST_NOT_FOUND,
      );
    }
    return result;
  }

  async checkIn(
    hotelId: string,
    reservationId: string,
    input: CheckInInput,
    actor: { id: string; role: StaffRole },
  ): Promise<Reservation> {
    return withTransaction(async (client) => {
      const reservation = await this.repo.findById(
        hotelId,
        reservationId,
        client,
      );
      if (!reservation) {
        throw AppError.notFound(
          `Reservation ${reservationId} not found`,
          ErrorCodes.RESERVATION_NOT_FOUND,
        );
      }

      assertReservationTransition(reservation.status, "checked_in");

      const overrides = input.overrides;
      const hasOverrideRequest = Boolean(
        overrides &&
        (overrides.allowBlockedRoom ||
          overrides.allowDirtyRoom ||
          overrides.allowOutOfOrderRoom ||
          overrides.allowUnpaidBalance),
      );

      if (hasOverrideRequest) {
        if (actor.role === "frontdesk") {
          throw AppError.forbidden(
            "Only managers can override check-in guards",
            ErrorCodes.OVERRIDE_NOT_ALLOWED,
          );
        }
        if (
          !overrides?.overrideReason ||
          overrides.overrideReason.trim().length < 5
        ) {
          throw AppError.badRequest(
            "An overrideReason (min 5 chars) is mandatory when overriding check-in guards",
            ErrorCodes.VALIDATION_ERROR,
          );
        }
      }

      // guard 1: balanceDue === 0
      if (
        compareMoney(reservation.balanceDue, "0.00") > 0 &&
        !overrides?.allowUnpaidBalance
      ) {
        throw AppError.conflict(
          `Check-in blocked: outstanding balance of NGN ${reservation.balanceDue}`,
          ErrorCodes.CHECK_IN_GUARD_FAILED,
        );
      }

      // Guard 2: active room allocation (or allocate provided roomId / auto-pick ready room)
      let allocation = await allocationsRepository.findActiveByReservationId(
        hotelId,
        reservation.id,
        client,
      );

      if (!allocation) {
        let targetRoomId = input.roomId;
        if (!targetRoomId) {
          const candidates = await roomsRepository.findAllocatableRoomsForTier(
            hotelId,
            reservation.roomTypeId,
            reservation.checkInDate,
            reservation.checkOutDate,
            client,
          );
          const readyRoom = candidates.find(
            (r) =>
              r.housekeeping === "clean" &&
              r.occupancy === "vacant" &&
              !r.isBlocked &&
              !r.outOfOrder,
          );
          if (!readyRoom) {
            throw AppError.conflict(
              "No clean, vacant, unblocked operational room is available to allocate for check-in",
              ErrorCodes.CHECK_IN_GUARD_FAILED,
            );
          }
          targetRoomId = readyRoom.id;
        }
        allocation = await allocationsService.allocateRoom(
          hotelId,
          { reservationId: reservation.id, roomId: targetRoomId },
          actor,
          client,
        );
      }

      // guard 3: room orthogonal readiness
      const room = await roomsRepository.findRoomById(
        hotelId,
        allocation.roomId,
        client,
      );
      if (!room) {
        throw AppError.notFound(
          "Allocated room not found",
          ErrorCodes.ROOM_NOT_FOUND,
        );
      }

      if (room.occupancy !== "vacant") {
        throw AppError.conflict(
          `Room ${room.roomNumber} is currently occupied`,
          ErrorCodes.CHECK_IN_GUARD_FAILED,
        );
      }
      if (room.housekeeping !== "clean" && !overrides?.allowDirtyRoom) {
        throw AppError.conflict(
          `Room ${room.roomNumber} housekeeping is '${room.housekeeping}' (must be clean)`,
          ErrorCodes.ROOM_NOT_READY,
        );
      }
      if (room.isBlocked && !overrides?.allowBlockedRoom) {
        throw AppError.conflict(
          `Room ${room.roomNumber} is administratively blocked`,
          ErrorCodes.ROOM_BLOCKED,
        );
      }
      if (room.outOfOrder && !overrides?.allowOutOfOrderRoom) {
        throw AppError.conflict(
          `Room ${room.roomNumber} is out of order due to an open high-severity issue`,
          ErrorCodes.ROOM_OUT_OF_ORDER,
        );
      }

      await roomsRepository.updateOccupancyAndHousekeeping(
        hotelId,
        room.id,
        "occupied",
        undefined,
        client,
      );

      const updated = await this.repo.updateStatus(
        hotelId,
        reservation.id,
        "checked_in",
        {},
        client,
      );

      await auditService.log(
        {
          hotelId,
          actorId: actor.id,
          actorRole: actor.role,
          action: hasOverrideRequest
            ? "reservation.checked_in_with_override"
            : "reservation.checked_in",
          entityType: "reservation",
          entityId: reservation.id,
          metadata: {
            reservationNumber: reservation.reservationNumber,
            roomNumber: room.roomNumber,
            overrides: hasOverrideRequest ? overrides : null,
          },
        },
        client,
      );

      return updated;
    });
  }

  async checkOut(
    hotelId: string,
    reservationId: string,
    actor: { id: string; role: StaffRole },
  ): Promise<Reservation> {
    return withTransaction(async (client) => {
      const reservation = await this.repo.findById(
        hotelId,
        reservationId,
        client,
      );
      if (!reservation) {
        throw AppError.notFound(
          `Reservation ${reservationId} not found`,
          ErrorCodes.RESERVATION_NOT_FOUND,
        );
      }

      assertReservationTransition(reservation.status, "checked_out");

      if (compareMoney(reservation.balanceDue, "0.00") > 0) {
        throw AppError.conflict(
          `Cannot check out with unpaid balance of NGN ${reservation.balanceDue}`,
          ErrorCodes.UNRESOLVED_BALANCE,
        );
      }

      const activeAlloc = await allocationsRepository.findActiveByReservationId(
        hotelId,
        reservation.id,
        client,
      );
      if (activeAlloc) {
        await allocationsRepository.release(
          hotelId,
          activeAlloc.id,
          actor.id,
          client,
        );
        await roomsRepository.updateOccupancyAndHousekeeping(
          hotelId,
          activeAlloc.roomId,
          "vacant",
          "dirty",
          client,
        );
      }

      const updated = await this.repo.updateStatus(
        hotelId,
        reservation.id,
        "checked_out",
        {},
        client,
      );

      await auditService.log(
        {
          hotelId,
          actorId: actor.id,
          actorRole: actor.role,
          action: "reservation.checked_out",
          entityType: "reservation",
          entityId: reservation.id,
          metadata: {
            reservationNumber: reservation.reservationNumber,
            releasedRoomNumber: activeAlloc?.roomNumber ?? null,
          },
        },
        client,
      );

      return updated;
    });
  }

  async cancelReservation(
    hotelId: string,
    reservationId: string,
    reason: string | undefined,
    actor: { id: string | null; role: string },
  ): Promise<Reservation> {
    return withTransaction(async (client) => {
      const reservation = await this.repo.findById(
        hotelId,
        reservationId,
        client,
      );
      if (!reservation) {
        throw AppError.notFound(
          `Reservation ${reservationId} not found`,
          ErrorCodes.RESERVATION_NOT_FOUND,
        );
      }

      assertReservationTransition(reservation.status, "cancelled");

      const activeAlloc = await allocationsRepository.findActiveByReservationId(
        hotelId,
        reservation.id,
        client,
      );
      if (activeAlloc) {
        await allocationsRepository.release(
          hotelId,
          activeAlloc.id,
          actor.id,
          client,
        );
      }

      const updated = await this.repo.updateStatus(
        hotelId,
        reservation.id,
        "cancelled",
        { cancellationReason: reason ?? "Cancelled" },
        client,
      );

      await auditService.log(
        {
          hotelId,
          actorId: actor.id,
          actorRole: actor.role,
          action: "reservation.cancelled",
          entityType: "reservation",
          entityId: reservation.id,
          metadata: {
            reservationNumber: reservation.reservationNumber,
            reason: reason ?? null,
          },
        },
        client,
      );

      return updated;
    });
  }

  async markNoShow(
    hotelId: string,
    reservationId: string,
    actor: { id: string | null; role: string },
    externalClient?: pg.PoolClient,
  ): Promise<Reservation> {
    const run = async (client: pg.PoolClient) => {
      const reservation = await this.repo.findById(
        hotelId,
        reservationId,
        client,
      );
      if (!reservation) {
        throw AppError.notFound(
          `Reservation ${reservationId} not found`,
          ErrorCodes.RESERVATION_NOT_FOUND,
        );
      }

      assertReservationTransition(reservation.status, "no_show");

      const activeAlloc = await allocationsRepository.findActiveByReservationId(
        hotelId,
        reservation.id,
        client,
      );
      if (activeAlloc) {
        await allocationsRepository.release(
          hotelId,
          activeAlloc.id,
          actor.id,
          client,
        );
      }

      const updated = await this.repo.updateStatus(
        hotelId,
        reservation.id,
        "no_show",
        {},
        client,
      );

      await auditService.log(
        {
          hotelId,
          actorId: actor.id,
          actorRole: actor.role,
          action: "reservation.no_show",
          entityType: "reservation",
          entityId: reservation.id,
          metadata: { reservationNumber: reservation.reservationNumber },
        },
        client,
      );

      return updated;
    };

    return externalClient ? run(externalClient) : withTransaction(run);
  }

  async processNoShows(
    hotelId: string,
    actor: { id: string | null; role: string },
  ): Promise<{ processedCount: number; reservations: Reservation[] }> {
    const todayDate = new Date().toISOString().slice(0, 10);

    return withTransaction(async (client) => {
      const due = await this.repo.findDueForNoShow(hotelId, todayDate, client);
      const processed: Reservation[] = [];
      for (const r of due) {
        const updated = await this.markNoShow(hotelId, r.id, actor, client);
        processed.push(updated);
      }
      return { processedCount: processed.length, reservations: processed };
    });
  }

  async rescheduleReservation(
    hotelId: string,
    reservationId: string,
    input: StaffRescheduleInput,
    actor: { id: string | null; role: string },
  ): Promise<{ original: Reservation; replacement: Reservation }> {
    const nights = calcNights(input.newCheckInDate, input.newCheckOutDate);

    return withTransaction(async (client) => {
      const original = await this.repo.findById(hotelId, reservationId, client);
      if (!original) {
        throw AppError.notFound(
          `Reservation ${reservationId} not found`,
          ErrorCodes.RESERVATION_NOT_FOUND,
        );
      }

      if (original.status !== "confirmed") {
        throw AppError.conflict(
          `Only confirmed reservations can be rescheduled (current: ${original.status})`,
          ErrorCodes.INVALID_STATUS_TRANSITION,
        );
      }

      const targetTierId = input.newRoomTypeId || original.roomTypeId;
      const tier = await roomsRepository.findTierById(
        hotelId,
        targetTierId,
        client,
      );
      if (!tier) {
        throw AppError.notFound(
          `Room tier ${targetTierId} not found`,
          ErrorCodes.ROOM_TYPE_NOT_FOUND,
        );
      }

      const available = await roomsService.isTierAvailable(
        hotelId,
        targetTierId,
        input.newCheckInDate,
        input.newCheckOutDate,
        client,
      );
      if (!available) {
        throw AppError.conflict(
          `No ${tier.name} rooms available for ${input.newCheckInDate} to ${input.newCheckOutDate}`,
          ErrorCodes.ROOM_TYPE_UNAVAILABLE,
        );
      }

      const activeAlloc = await allocationsRepository.findActiveByReservationId(
        hotelId,
        original.id,
        client,
      );
      if (activeAlloc) {
        await allocationsRepository.release(
          hotelId,
          activeAlloc.id,
          actor.id,
          client,
        );
      }

      const newTotal = multiplyMoney(tier.basePrice, nights);
      const carriedPaid =
        compareMoney(original.amountPaid, newTotal) > 0
          ? newTotal
          : original.amountPaid;
      const newBalance = subtractMoney(newTotal, carriedPaid);
      const nextStatus: ReservationStatus =
        compareMoney(newBalance, "0.00") === 0
          ? "confirmed"
          : "pending_payment";
      const expiresAt =
        nextStatus === "pending_payment"
          ? new Date(Date.now() + 15 * 60 * 1000)
          : null;

      const replacement = await this.repo.create(
        {
          hotelId,
          reservationNumber: generateReservationNumber(),
          roomTypeId: targetTierId,
          guestId: original.guestId,
          checkInDate: input.newCheckInDate,
          checkOutDate: input.newCheckOutDate,
          source: original.source,
          totalAmount: newTotal,
          amountPaid: carriedPaid,
          balanceDue: newBalance,
          status: nextStatus,
          expiresAt,
          rescheduledFromId: original.id,
          specialRequests: original.specialRequests,
          createdBy: actor.id,
        },
        client,
      );

      // move succeeded payments to replacement if paid was carried
      if (compareMoney(carriedPaid, "0.00") > 0) {
        await client.query(
          `UPDATE payments SET "reservationId" = $1, "updatedAt" = NOW()
           WHERE "reservationId" = $2 AND "hotelId" = $3 AND status = 'succeeded'`,
          [replacement.id, original.id, hotelId],
        );
      }

      const closedOriginal = await this.repo.updateStatus(
        hotelId,
        original.id,
        "cancelled",
        {
          cancellationReason: `Rescheduled to ${replacement.reservationNumber}`,
          rescheduledToId: replacement.id,
        },
        client,
      );

      await auditService.log(
        {
          hotelId,
          actorId: actor.id,
          actorRole: actor.role,
          action: "reservation.rescheduled",
          entityType: "reservation",
          entityId: original.id,
          metadata: {
            originalNumber: original.reservationNumber,
            replacementNumber: replacement.reservationNumber,
          },
        },
        client,
      );

      return { original: closedOriginal, replacement };
    });
  }
}

export const reservationsService = new ReservationsService();
