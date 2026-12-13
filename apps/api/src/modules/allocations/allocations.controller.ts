import { Request, Response, NextFunction } from "express";
import { allocationsService } from "./allocations.service.js";
import {
  createAllocationSchema,
  reassignAllocationSchema,
} from "../../shared/validations/index.js";

export class AllocationsController {
  async allocate(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createAllocationSchema.parse(req.body);
      const allocation = await allocationsService.allocateRoom(
        req.hotelId!,
        input,
        { id: req.user!.id, role: req.user!.role },
      );
      return res.status(201).json({ success: true, data: allocation });
    } catch (err) {
      return next(err);
    }
  }

  async reassign(req: Request, res: Response, next: NextFunction) {
    try {
      const input = reassignAllocationSchema.parse(req.body);
      const allocation = await allocationsService.reassignRoom(
        req.hotelId!,
        input,
        { id: req.user!.id, role: req.user!.role },
      );
      return res.status(200).json({ success: true, data: allocation });
    } catch (err) {
      return next(err);
    }
  }
}

export const allocationsController = new AllocationsController();
