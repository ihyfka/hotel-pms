import { Request, Response, NextFunction } from "express";
import { reportsService } from "./reports.service.js";
import {
  createShiftHandoverNoteSchema,
  queryReportDateSchema,
} from "../../shared/validations/index.js";

export class ReportsController {
  async shiftSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const { date, shiftName } = queryReportDateSchema.parse(req.query);
      const summary = await reportsService.getShiftSummary(
        req.hotelId!,
        date,
        shiftName,
        {
          id: req.user!.id,
          name: req.user!.name,
          workerId: req.user!.workerId,
        },
      );
      return res.status(200).json({ success: true, data: summary });
    } catch (err) {
      return next(err);
    }
  }

  async addHandoverNote(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createShiftHandoverNoteSchema.parse(req.body);
      const note = await reportsService.addShiftHandoverNote(
        req.hotelId!,
        input,
        req.user!.id,
      );
      return res.status(201).json({ success: true, data: note });
    } catch (err) {
      return next(err);
    }
  }

  async executive(req: Request, res: Response, next: NextFunction) {
    try {
      const { date } = queryReportDateSchema.parse(req.query);
      const report = await reportsService.getExecutiveReport(req.hotelId!, date);
      return res.status(200).json({ success: true, data: report });
    } catch (err) {
      return next(err);
    }
  }
}

export const reportsController = new ReportsController();
