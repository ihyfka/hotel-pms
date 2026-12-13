import pg from "pg";
import { withTransaction } from "../../config/database.js";
import { AppError } from "../../shared/errors/AppError.js";
import { ErrorCodes } from "../../shared/errors/errorCodes.js";
import { auditService } from "../audit/audit.service.js";
import { roomsRepository, RoomsRepository } from "./rooms.repository.js";
import type {
  HousekeepingStatus,
  Room,
  RoomTier,
  StaffRole,
  TierAvailability,
} from "../../shared/types/index.js";
import type {
  QueryRoomsInput,
  UpdateRoomTierInput,
} from "../../shared/validations/index.js";

export class RoomsService {
  constructor(private readonly repo: RoomsRepository = roomsRepository) {}

  async getTiers(hotelId: string): Promise<RoomTier[]> {
    return this.repo.findTiers(hotelId);
  }

  async updateTier(
    hotelId: string,
    tierId: string,
    input: UpdateRoomTierInput,
    actor: { id: string; role: StaffRole },
  ): Promise<RoomTier> {
    return withTransaction(async (client) => {
      const existing = await this.repo.findTierById(hotelId, tierId, client);
      if (!existing) {
        throw AppError.notFound(
          `Room tier ${tierId} not found`,
          ErrorCodes.ROOM_TYPE_NOT_FOUND,
        );
      }

      const updated = await this.repo.updateTier(hotelId, tierId, input, client);
      if (!updated) {
        throw AppError.notFound(
          `Room tier ${tierId} not found`,
          ErrorCodes.ROOM_TYPE_NOT_FOUND,
        );
      }

      await auditService.log(
        {
          hotelId,
          actorId: actor.id,
          actorRole: actor.role,
          action: "room_tier.updated",
          entityType: "room_tier",
          entityId: tierId,
          metadata: {
            previousBasePrice: existing.basePrice,
            newBasePrice: updated.basePrice,
          },
        },
        client,
      );

      return updated;
    });
  }

  async checkAvailability(
    hotelId: string,
    checkInDate: string,
    checkOutDate: string,
    client?: pg.PoolClient,
  ): Promise<TierAvailability[]> {
    if (checkOutDate <= checkInDate) {
      throw AppError.badRequest(
        "checkOutDate must be after checkInDate",
        ErrorCodes.INVALID_DATE_RANGE,
      );
    }
    return this.repo.getDynamicTierAvailability(
      hotelId,
      checkInDate,
      checkOutDate,
      client,
    );
  }

  async isTierAvailable(
    hotelId: string,
    roomTypeId: string,
    checkInDate: string,
    checkOutDate: string,
    client?: pg.PoolClient,
  ): Promise<boolean> {
    const tiers = await this.checkAvailability(
      hotelId,
      checkInDate,
      checkOutDate,
      client,
    );
    const tier = tiers.find((t) => t.roomTypeId === roomTypeId);
    return Boolean(tier && tier.availableCount > 0);
  }

  async listRooms(hotelId: string, filters: QueryRoomsInput): Promise<Room[]> {
    return this.repo.findAllRooms(hotelId, filters);
  }

  async getRoomById(hotelId: string, roomId: string): Promise<Room> {
    const room = await this.repo.findRoomById(hotelId, roomId);
    if (!room) {
      throw AppError.notFound(
        `Room ${roomId} not found`,
        ErrorCodes.ROOM_NOT_FOUND,
      );
    }
    return room;
  }

  async updateHousekeeping(
    hotelId: string,
    roomId: string,
    housekeeping: HousekeepingStatus,
    actor: { id: string; role: StaffRole },
  ): Promise<Room> {
    return withTransaction(async (client) => {
      const existing = await this.repo.findRoomById(hotelId, roomId, client);
      if (!existing) {
        throw AppError.notFound(
          `Room ${roomId} not found`,
          ErrorCodes.ROOM_NOT_FOUND,
        );
      }

      const updated = await this.repo.updateHousekeeping(
        hotelId,
        roomId,
        housekeeping,
        client,
      );

      await auditService.log(
        {
          hotelId,
          actorId: actor.id,
          actorRole: actor.role,
          action: "room.housekeeping_updated",
          entityType: "room",
          entityId: roomId,
          metadata: {
            roomNumber: existing.roomNumber,
            from: existing.housekeeping,
            to: housekeeping,
          },
        },
        client,
      );

      return updated!;
    });
  }

  async updateBlock(
    hotelId: string,
    roomId: string,
    isBlocked: boolean,
    reason: string | undefined,
    actor: { id: string; role: StaffRole },
  ): Promise<Room> {
    return withTransaction(async (client) => {
      const existing = await this.repo.findRoomById(hotelId, roomId, client);
      if (!existing) {
        throw AppError.notFound(
          `Room ${roomId} not found`,
          ErrorCodes.ROOM_NOT_FOUND,
        );
      }

      const updated = await this.repo.updateBlock(
        hotelId,
        roomId,
        isBlocked,
        client,
      );

      await auditService.log(
        {
          hotelId,
          actorId: actor.id,
          actorRole: actor.role,
          action: isBlocked ? "room.blocked" : "room.unblocked",
          entityType: "room",
          entityId: roomId,
          metadata: {
            roomNumber: existing.roomNumber,
            reason: reason ?? null,
          },
        },
        client,
      );

      return updated!;
    });
  }
}

export const roomsService = new RoomsService();
