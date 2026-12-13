import pg from "pg";
import { withTransaction } from "../../config/database.js";
import { AppError } from "../../shared/errors/AppError.js";
import { ErrorCodes } from "../../shared/errors/errorCodes.js";
import { auditService } from "../audit/audit.service.js";
import { roomsRepository } from "../rooms/rooms.repository.js";
import { reservationsRepository } from "../reservations/reservations.repository.js";
import {
  allocationsRepository,
  AllocationsRepository,
} from "./allocations.repository.js";
import type { RoomAllocation, StaffRole } from "../../shared/types/index.js";
import type {
  CreateAllocationInput,
  ReassignAllocationInput,
} from "../../shared/validations/index.js";

export class AllocationsService {
  constructor(
    private readonly repo: AllocationsRepository = allocationsRepository,
  ) {}

  async allocateRoom(
    hotelId: string,
    input: CreateAllocationInput,
    actor: { id: string; role: StaffRole },
    externalClient?: pg.PoolClient,
  ): Promise<RoomAllocation> {
    const run = async (client: pg.PoolClient) => {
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
        reservation.status !== "confirmed" &&
        reservation.status !== "checked_in"
      ) {
        throw AppError.badRequest(
          `Only confirmed or checked-in reservations can be allocated (current: ${reservation.status})`,
          ErrorCodes.INVALID_STATUS_TRANSITION,
        );
      }

      const existingAlloc = await this.repo.findActiveByReservationId(
        hotelId,
        input.reservationId,
        client,
      );
      if (existingAlloc) {
        throw AppError.conflict(
          `Reservation ${reservation.reservationNumber} already has an active allocation`,
          ErrorCodes.RESERVATION_ALREADY_ALLOCATED,
        );
      }

      const room = await roomsRepository.findRoomById(
        hotelId,
        input.roomId,
        client,
      );
      if (!room) {
        throw AppError.notFound(
          `Room ${input.roomId} not found`,
          ErrorCodes.ROOM_NOT_FOUND,
        );
      }

      if (room.roomTypeId !== reservation.roomTypeId) {
        throw AppError.badRequest(
          `Room ${room.roomNumber} (${room.roomTypeName}) does not match reservation tier (${reservation.roomTypeName})`,
          ErrorCodes.ROOM_TIER_MISMATCH,
        );
      }

      const rangeStart = new Date(`${reservation.checkInDate}T14:00:00Z`);
      const rangeEnd = new Date(`${reservation.checkOutDate}T11:00:00Z`);

      try {
        const allocation = await this.repo.create(
          {
            hotelId,
            reservationId: reservation.id,
            roomId: room.id,
            assignedRangeStart: rangeStart,
            assignedRangeEnd: rangeEnd,
            assignedBy: actor.id,
            notes: input.notes,
          },
          client,
        );

        await auditService.log(
          {
            hotelId,
            actorId: actor.id,
            actorRole: actor.role,
            action: "allocation.created",
            entityType: "room_allocation",
            entityId: allocation.id,
            metadata: {
              reservationNumber: reservation.reservationNumber,
              roomNumber: room.roomNumber,
            },
          },
          client,
        );

        return allocation;
      } catch (err: any) {
        if (err.code === "23P01" || err.code === "23505") {
          throw AppError.conflict(
            `Room ${room.roomNumber} is already allocated for overlapping dates`,
            ErrorCodes.ROOM_ALREADY_ALLOCATED,
          );
        }
        throw err;
      }
    };

    return externalClient ? run(externalClient) : withTransaction(run);
  }

  async reassignRoom(
    hotelId: string,
    input: ReassignAllocationInput,
    actor: { id: string; role: StaffRole },
  ): Promise<RoomAllocation> {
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
        reservation.status !== "confirmed" &&
        reservation.status !== "checked_in"
      ) {
        throw AppError.badRequest(
          `Cannot reassign room for reservation in status '${reservation.status}'`,
          ErrorCodes.INVALID_STATUS_TRANSITION,
        );
      }

      const newRoom = await roomsRepository.findRoomById(
        hotelId,
        input.newRoomId,
        client,
      );
      if (!newRoom) {
        throw AppError.notFound(
          `Room ${input.newRoomId} not found`,
          ErrorCodes.ROOM_NOT_FOUND,
        );
      }
      if (newRoom.roomTypeId !== reservation.roomTypeId) {
        throw AppError.badRequest(
          `Room ${newRoom.roomNumber} does not match reservation tier`,
          ErrorCodes.ROOM_TIER_MISMATCH,
        );
      }
      if (newRoom.isBlocked || newRoom.outOfOrder) {
        throw AppError.conflict(
          `Room ${newRoom.roomNumber} is blocked or out of order`,
          ErrorCodes.ROOM_OUT_OF_ORDER,
        );
      }

      const previousAlloc = await this.repo.findActiveByReservationId(
        hotelId,
        reservation.id,
        client,
      );

      if (previousAlloc) {
        await this.repo.release(hotelId, previousAlloc.id, actor.id, client);
        if (reservation.status === "checked_in") {
          await roomsRepository.updateOccupancyAndHousekeeping(
            hotelId,
            previousAlloc.roomId,
            "vacant",
            "dirty",
            client,
          );
        }
      }

      const rangeStart = new Date(`${reservation.checkInDate}T14:00:00Z`);
      const rangeEnd = new Date(`${reservation.checkOutDate}T11:00:00Z`);

      const nextAlloc = await this.repo.create(
        {
          hotelId,
          reservationId: reservation.id,
          roomId: newRoom.id,
          assignedRangeStart: rangeStart,
          assignedRangeEnd: rangeEnd,
          assignedBy: actor.id,
          notes: input.notes,
        },
        client,
      );

      if (reservation.status === "checked_in") {
        await roomsRepository.updateOccupancyAndHousekeeping(
          hotelId,
          newRoom.id,
          "occupied",
          undefined,
          client,
        );
      }

      await auditService.log(
        {
          hotelId,
          actorId: actor.id,
          actorRole: actor.role,
          action: "allocation.reassigned",
          entityType: "room_allocation",
          entityId: nextAlloc.id,
          metadata: {
            reservationNumber: reservation.reservationNumber,
            previousRoomNumber: previousAlloc?.roomNumber ?? null,
            newRoomNumber: newRoom.roomNumber,
            notes: input.notes ?? null,
          },
        },
        client,
      );

      return nextAlloc;
    });
  }
}

export const allocationsService = new AllocationsService();
