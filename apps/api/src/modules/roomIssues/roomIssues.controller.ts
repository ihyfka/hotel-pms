import { Request, Response, NextFunction } from "express";
import { roomIssuesService } from "./roomIssues.service.js";
import {
  createRoomIssueSchema,
  queryRoomIssuesSchema,
  resolveRoomIssueSchema,
} from "../../shared/validations/index.js";

export class RoomIssuesController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = queryRoomIssuesSchema.parse(req.query);
      const issues = await roomIssuesService.listIssues(req.hotelId!, filters);
      return res.status(200).json({ success: true, data: issues });
    } catch (err) {
      return next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createRoomIssueSchema.parse(req.body);
      const issue = await roomIssuesService.createIssue(req.hotelId!, input, {
        id: req.user!.id,
        role: req.user!.role,
      });
      return res.status(201).json({ success: true, data: issue });
    } catch (err) {
      return next(err);
    }
  }

  async resolve(req: Request, res: Response, next: NextFunction) {
    try {
      const input = resolveRoomIssueSchema.parse(req.body);
      const issue = await roomIssuesService.resolveIssue(
        req.hotelId!,
        String(req.params.id),
        input,
        { id: req.user!.id, role: req.user!.role },
      );
      return res.status(200).json({ success: true, data: issue });
    } catch (err) {
      return next(err);
    }
  }
}

export const roomIssuesController = new RoomIssuesController();
