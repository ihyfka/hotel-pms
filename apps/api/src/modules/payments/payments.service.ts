import crypto from "node:crypto";
import { withTransaction } from "../../config/database.js";
import { env } from "../../config/env.js";
import { AppError } from "../../shared/errors/AppError.js";
import { ErrorCodes } from "../../shared/errors/errorCodes.js";
import {
  compareMoney,
  formatMoney,
  multiplyMoney,
} from "../../shared/utils/money.js";
import { serializePayment } from "../../shared/utils/serialize.js";
import { auditService } from "../audit/audit.service.js";
import { roomsRepository } from "../rooms/rooms.repository.js";
import { roomsService } from "../rooms/rooms.service.js";
import { reservationsRepository } from "../reservations/reservations.repository.js";
import {
  paymentsRepository,
  PaymentsRepository,
} from "./payments.repository.js";
import type {
  BachsCheckoutSession,
  Payment,
  Reservation,
  StaffRole,
} from "../../shared/types/index.js";
import type {
  BachsWebhookInput,
  CreateManualPaymentInput,
  ResolveNoRoomInput,
} from "../../shared/validations/index.js";

export function signBachsPayload(rawBody: string): string {
  return crypto
    .createHmac("sha256", env.BACHS_WEBHOOK_SECRET)
    .update(rawBody)
    .digest("hex");
}

export function verifyBachsSignature(
  rawBody: string,
  signatureHeader: string | undefined,
): boolean {
  if (!signatureHeader) return false;
  const expected = signBachsPayload(rawBody);
  const provided = signatureHeader.trim();
  if (expected.length !== provided.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(expected, "utf8"),
    Buffer.from(provided, "utf8"),
  );
}

export function isProviderEventConflict(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const databaseError = error as { code?: unknown; constraint?: unknown };
  return (
    databaseError.code === "23505" &&
    databaseError.constraint === "uniq_payments_provider_event"
  );
}

export class PaymentsService {
  constructor(private readonly repo: PaymentsRepository = paymentsRepository) {}

  async listByReservation(
    hotelId: string,
    reservationId: string,
  ): Promise<Payment[]> {
    const res = await reservationsRepository.findById(hotelId, reservationId);
    if (!res) {
      throw AppError.notFound(
        `Reservation ${reservationId} not found`,
        ErrorCodes.RESERVATION_NOT_FOUND,
      );
    }
    return this.repo.findByReservationId(hotelId, reservationId);
  }

  async createBachsCheckout(
    hotelId: string,
    reservationId: string,
  ): Promise<BachsCheckoutSession> {
    return withTransaction(async (client) => {
      const reservation = await reservationsRepository.findById(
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
      if (reservation.status !== "pending_payment") {
        throw AppError.conflict(
          `Cannot start Bachs checkout for reservation in status '${reservation.status}'`,
          ErrorCodes.INVALID_STATUS_TRANSITION,
        );
      }
      if (compareMoney(reservation.balanceDue, "0.00") <= 0) {
        throw AppError.conflict(
          "Reservation has no balance due",
          ErrorCodes.INVALID_PAYMENT_AMOUNT,
        );
      }

      const providerRef = `BACHS-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
      const checkoutUrl = `${env.BACHS_CHECKOUT_BASE_URL}/${providerRef}`;

      const payRes = await client.query(
        `INSERT INTO payments (
          "hotelId", "reservationId", method, amount, status, "providerReference", "checkoutUrl"
        )
        VALUES ($1, $2, 'bachs', $3, 'pending', $4, $5)
        RETURNING *`,
        [
          hotelId,
          reservation.id,
          reservation.balanceDue,
          providerRef,
          checkoutUrl,
        ],
      );

      return {
        payment: serializePayment(payRes.rows[0]),
        checkoutUrl,
        expiresAt: reservation.expiresAt!,
      };
    });
  }

  async handleBachsWebhook(
    hotelId: string,
    rawBody: string,
    signatureHeader: string | undefined,
    payload: BachsWebhookInput,
  ): Promise<{ deduplicated: boolean; reservationStatus: string }> {
    if (!verifyBachsSignature(rawBody, signatureHeader)) {
      throw AppError.unauthorized(
        "Invalid Bachs webhook HMAC signature",
        ErrorCodes.INVALID_WEBHOOK_SIGNATURE,
      );
    }

    return withTransaction(async (client) => {
      // idempotency check by providerEventId
      const existingEvent = await this.repo.findByProviderEventId(
        hotelId,
        payload.eventId,
        client,
      );
      if (existingEvent) {
        const res = await reservationsRepository.findByIdRaw(
          hotelId,
          existingEvent.reservationId,
          client,
        );
        return {
          deduplicated: true,
          reservationStatus: res?.status ?? "unknown",
        };
      }

      const reservation = await reservationsRepository.findByIdRaw(
        hotelId,
        payload.reservationId,
        client,
      );
      if (!reservation) {
        throw AppError.notFound(
          `Reservation ${payload.reservationId} not found`,
          ErrorCodes.RESERVATION_NOT_FOUND,
        );
      }

      const pendingPayment = await this.repo.findByProviderReference(
        hotelId,
        payload.providerReference,
        client,
      );

      const amountStr = formatMoney(payload.amount);
      const paidAt = payload.paidAt ? new Date(payload.paidAt) : new Date();

      if (payload.event === "collection.failed") {
        if (pendingPayment) {
          await client.query(
            `UPDATE payments
             SET status = 'failed', "providerEventId" = $1, "updatedAt" = NOW()
             WHERE id = $2`,
            [payload.eventId, pendingPayment.id],
          );
        }
        return {
          deduplicated: false,
          reservationStatus: reservation.status,
        };
      }

      // collection.success
      if (pendingPayment) {
        await client.query(
          `UPDATE payments
           SET status = 'succeeded', "providerEventId" = $1, "paidAt" = $2, "updatedAt" = NOW()
           WHERE id = $3`,
          [payload.eventId, paidAt, pendingPayment.id],
        );
      } else {
        await client.query(
          `INSERT INTO payments (
            "hotelId", "reservationId", method, amount, status, "providerReference", "providerEventId", "paidAt"
          )
          VALUES ($1, $2, 'bachs', $3, 'succeeded', $4, $5, $6)`,
          [
            hotelId,
            reservation.id,
            amountStr,
            payload.providerReference,
            payload.eventId,
            paidAt,
          ],
        );
      }

      const updatedFinancials =
        await reservationsRepository.recomputeFinancials(
          hotelId,
          reservation.id,
          client,
        );

      const isHoldExpired =
        reservation.status === "expired" ||
        (reservation.status === "pending_payment" &&
          reservation.expiresAt !== null &&
          new Date(reservation.expiresAt) <= new Date());

      let nextStatus = updatedFinancials.status;

      if (
        reservation.status === "pending_payment" &&
        !isHoldExpired &&
        compareMoney(updatedFinancials.balanceDue, "0.00") === 0
      ) {
        const confirmed = await reservationsRepository.updateStatus(
          hotelId,
          reservation.id,
          "confirmed",
          {},
          client,
        );
        nextStatus = confirmed.status;
      } else if (isHoldExpired) {
        // late webhook recovery: check if tier availability still exists
        const stillAvailable = await roomsService.isTierAvailable(
          hotelId,
          reservation.roomTypeId,
          reservation.checkInDate,
          reservation.checkOutDate,
          client,
        );

        const recovered = await reservationsRepository.updateStatus(
          hotelId,
          reservation.id,
          stillAvailable ? "confirmed" : "payment_received_no_room",
          {},
          client,
        );
        nextStatus = recovered.status;
      }

      await auditService.log(
        {
          hotelId,
          actorId: null,
          actorRole: "bachs_webhook",
          action: "payment.bachs_collection_succeeded",
          entityType: "reservation",
          entityId: reservation.id,
          metadata: {
            eventId: payload.eventId,
            providerReference: payload.providerReference,
            amount: amountStr,
            lateWebhook: isHoldExpired,
            resultingStatus: nextStatus,
          },
        },
        client,
      );

      return { deduplicated: false, reservationStatus: nextStatus };
    }).catch(async (error: unknown) => {
      if (!isProviderEventConflict(error)) throw error;

      const duplicate = await this.repo.findByProviderEventId(
        hotelId,
        payload.eventId,
      );
      if (!duplicate) throw error;

      const reservation = await reservationsRepository.findByIdRaw(
        hotelId,
        duplicate.reservationId,
      );
      return {
        deduplicated: true,
        reservationStatus: reservation?.status ?? "unknown",
      };
    });
  }

  async recordManualPayment(
    hotelId: string,
    input: CreateManualPaymentInput,
    actor: { id: string; role: StaffRole },
  ): Promise<{ payment: Payment; reservation: Reservation }> {
    return withTransaction(async (client) => {
      const reservation = await reservationsRepository.findById(
        hotelId,
        input.reservationId,
        client,
      );
      if (!reservation) {
        throw AppError.notFound(
          `Reservation ${input.reservationId} not found`,
          ErrorCodes.RESERVATION_NOT_FOUND,
        );
      }

      if (
        ["cancelled", "no_show", "expired", "checked_out"].includes(
          reservation.status,
        )
      ) {
        throw AppError.conflict(
          `Cannot record payment for reservation in status '${reservation.status}'`,
          ErrorCodes.INVALID_STATUS_TRANSITION,
        );
      }

      const amountStr = formatMoney(input.amount);
      if (compareMoney(amountStr, reservation.balanceDue) > 0) {
        throw AppError.badRequest(
          `Payment amount (NGN ${amountStr}) exceeds balance due (NGN ${reservation.balanceDue})`,
          ErrorCodes.INVALID_PAYMENT_AMOUNT,
        );
      }

      const providerRef =
        input.providerReference ||
        `MAN-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

      const payRes = await client.query(
        `INSERT INTO payments (
          "hotelId", "reservationId", method, amount, status, "providerReference", "paidAt", "recordedBy", notes
        )
        VALUES ($1, $2, $3, $4, 'succeeded', $5, NOW(), $6, $7)
        RETURNING *`,
        [
          hotelId,
          reservation.id,
          input.method,
          amountStr,
          providerRef,
          actor.id,
          input.notes ?? null,
        ],
      );

      let updatedReservation = await reservationsRepository.recomputeFinancials(
        hotelId,
        reservation.id,
        client,
      );

      if (
        updatedReservation.status === "pending_payment" &&
        compareMoney(updatedReservation.balanceDue, "0.00") === 0
      ) {
        updatedReservation = await reservationsRepository.updateStatus(
          hotelId,
          reservation.id,
          "confirmed",
          {},
          client,
        );
      }

      await auditService.log(
        {
          hotelId,
          actorId: actor.id,
          actorRole: actor.role,
          action: "payment.manual_recorded",
          entityType: "payment",
          entityId: payRes.rows[0].id,
          metadata: {
            reservationNumber: reservation.reservationNumber,
            method: input.method,
            amount: amountStr,
          },
        },
        client,
      );

      return {
        payment: serializePayment(payRes.rows[0]),
        reservation: updatedReservation,
      };
    });
  }

  async refundPayment(
    hotelId: string,
    paymentId: string,
    reason: string | undefined,
    actor: { id: string; role: StaffRole },
  ): Promise<{ payment: Payment; reservation: Reservation }> {
    return withTransaction(async (client) => {
      const existing = await this.repo.findById(hotelId, paymentId, client);
      if (!existing) {
        throw AppError.notFound(
          `Payment ${paymentId} not found`,
          ErrorCodes.PAYMENT_NOT_FOUND,
        );
      }
      if (existing.status !== "succeeded") {
        throw AppError.conflict(
          `Only succeeded payments can be refunded (current: ${existing.status})`,
          ErrorCodes.INVALID_STATUS_TRANSITION,
        );
      }

      const payRes = await client.query(
        `UPDATE payments
         SET status = 'refunded', notes = COALESCE($1, notes), "updatedAt" = NOW()
         WHERE id = $2 AND "hotelId" = $3
         RETURNING *`,
        [reason ?? "Manual refund issued", paymentId, hotelId],
      );

      const reservation = await reservationsRepository.recomputeFinancials(
        hotelId,
        existing.reservationId,
        client,
      );

      await auditService.log(
        {
          hotelId,
          actorId: actor.id,
          actorRole: actor.role,
          action: "payment.refunded",
          entityType: "payment",
          entityId: paymentId,
          metadata: {
            reservationId: existing.reservationId,
            amount: existing.amount,
            reason: reason ?? null,
          },
        },
        client,
      );

      return {
        payment: serializePayment(payRes.rows[0]),
        reservation,
      };
    });
  }

  async resolveNoRoom(
    hotelId: string,
    reservationId: string,
    input: ResolveNoRoomInput,
    actor: { id: string; role: StaffRole },
  ): Promise<Reservation> {
    return withTransaction(async (client) => {
      const reservation = await reservationsRepository.findByIdRaw(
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
      if (reservation.status !== "payment_received_no_room") {
        throw AppError.conflict(
          `Reservation is not in 'payment_received_no_room' status`,
          ErrorCodes.INVALID_STATUS_TRANSITION,
        );
      }

      if (input.action === "refund") {
        await client.query(
          `UPDATE payments
           SET status = 'refunded', notes = $1, "updatedAt" = NOW()
           WHERE "reservationId" = $2 AND "hotelId" = $3 AND status = 'succeeded'`,
          [input.reason, reservationId, hotelId],
        );
        await reservationsRepository.recomputeFinancials(
          hotelId,
          reservationId,
          client,
        );
        const cancelled = await reservationsRepository.updateStatus(
          hotelId,
          reservationId,
          "cancelled",
          { cancellationReason: input.reason },
          client,
        );

        await auditService.log(
          {
            hotelId,
            actorId: actor.id,
            actorRole: actor.role,
            action: "payment.no_room_refunded",
            entityType: "reservation",
            entityId: reservationId,
            metadata: { reason: input.reason },
          },
          client,
        );

        return cancelled;
      }

      // action === 'rebook'
      if (input.newCheckOutDate <= input.newCheckInDate) {
        throw AppError.badRequest(
          "newCheckOutDate must be after newCheckInDate",
          ErrorCodes.INVALID_DATE_RANGE,
        );
      }

      const tier = await roomsRepository.findTierById(
        hotelId,
        input.newRoomTypeId,
        client,
      );
      if (!tier) {
        throw AppError.notFound(
          `Room tier ${input.newRoomTypeId} not found`,
          ErrorCodes.ROOM_TYPE_NOT_FOUND,
        );
      }

      const available = await roomsService.isTierAvailable(
        hotelId,
        input.newRoomTypeId,
        input.newCheckInDate,
        input.newCheckOutDate,
        client,
      );
      if (!available) {
        throw AppError.conflict(
          `Selected dates/tier have no availability`,
          ErrorCodes.ROOM_TYPE_UNAVAILABLE,
        );
      }

      const nights = Math.round(
        (new Date(`${input.newCheckOutDate}T00:00:00Z`).getTime() -
          new Date(`${input.newCheckInDate}T00:00:00Z`).getTime()) /
          (1000 * 60 * 60 * 24),
      );
      const newTotal = multiplyMoney(tier.basePrice, nights);

      await client.query(
        `UPDATE reservations
         SET "roomTypeId" = $1,
             "checkInDate" = $2,
             "checkOutDate" = $3,
             "totalAmount" = GREATEST($4::numeric, "amountPaid"),
             "balanceDue" = GREATEST(0, GREATEST($4::numeric, "amountPaid") - "amountPaid"),
             status = 'confirmed',
             "confirmedAt" = NOW(),
             "updatedAt" = NOW()
         WHERE id = $5 AND "hotelId" = $6`,
        [
          input.newRoomTypeId,
          input.newCheckInDate,
          input.newCheckOutDate,
          newTotal,
          reservationId,
          hotelId,
        ],
      );

      const updated = (await reservationsRepository.findByIdRaw(
        hotelId,
        reservationId,
        client,
      ))!;

      await auditService.log(
        {
          hotelId,
          actorId: actor.id,
          actorRole: actor.role,
          action: "payment.no_room_rebooked",
          entityType: "reservation",
          entityId: reservationId,
          metadata: {
            newRoomTypeId: input.newRoomTypeId,
            newCheckInDate: input.newCheckInDate,
            newCheckOutDate: input.newCheckOutDate,
          },
        },
        client,
      );

      return updated;
    });
  }
}

export const paymentsService = new PaymentsService();
