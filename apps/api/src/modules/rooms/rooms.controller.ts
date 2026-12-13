import { Request, Response, NextFunction } from "express";
import { roomsService } from "./rooms.service.js";
import {
  queryAvailabilitySchema,
  queryRoomsSchema,
  updateRoomBlockSchema,
  updateRoomHousekeepingSchema,
  updateRoomTierSchema,
} from "../../shared/validations/index.js";

export class RoomsController {
  async listTiers(req: Request, res: Response, next: NextFunction) {
    try {
      const tiers = await roomsService.getTiers(req.hotelId!);
      return res.status(200).json({ success: true, data: tiers });
    } catch (err) {
      return next(err);
    }
  }

  async updateTier(req: Request, res: Response, next: NextFunction) {
    try {
      const input = updateRoomTierSchema.parse(req.body);
      const updated = await roomsService.updateTier(
        req.hotelId!,
        String(req.params.id),
        input,
        { id: req.user!.id, role: req.user!.role },
      );
      return res.status(200).json({ success: true, data: updated });
    } catch (err) {
      return next(err);
    }
  }

  async getAvailability(req: Request, res: Response, next: NextFunction) {
    try {
      const { checkInDate, checkOutDate } = queryAvailabilitySchema.parse(
        req.query,
      );
      const availability = await roomsService.checkAvailability(
        req.hotelId!,
        checkInDate,
        checkOutDate,
      );
      return res.status(200).json({ success: true, data: availability });
    } catch (err) {
      return next(err);
    }
  }

  async listRooms(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = queryRoomsSchema.parse(req.query);
      const rooms = await roomsService.listRooms(req.hotelId!, filters);
      return res.status(200).json({ success: true, data: rooms });
    } catch (err) {
      return next(err);
    }
  }

  async getRoom(req: Request, res: Response, next: NextFunction) {
    try {
      const room = await roomsService.getRoomById(
        req.hotelId!,
        String(req.params.id),
      );
      return res.status(200).json({ success: true, data: room });
    } catch (err) {
      return next(err);
    }
  }

  async updateHousekeeping(req: Request, res: Response, next: NextFunction) {
    try {
      const { housekeeping } = updateRoomHousekeepingSchema.parse(req.body);
      const room = await roomsService.updateHousekeeping(
        req.hotelId!,
        String(req.params.id),
        housekeeping,
        { id: req.user!.id, role: req.user!.role },
      );
      return res.status(200).json({ success: true, data: room });
    } catch (err) {
      return next(err);
    }
  }

  async updateBlock(req: Request, res: Response, next: NextFunction) {
    try {
      const { isBlocked, reason } = updateRoomBlockSchema.parse(req.body);
      const room = await roomsService.updateBlock(
        req.hotelId!,
        String(req.params.id),
        isBlocked,
        reason,
        { id: req.user!.id, role: req.user!.role },
      );
      return res.status(200).json({ success: true, data: room });
    } catch (err) {
      return next(err);
    }
  }
}

export const roomsController = new RoomsController();
