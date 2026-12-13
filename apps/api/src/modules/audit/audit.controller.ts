import { Request, Response, NextFunction } from "express";
import { auditService } from "./audit.service.js";
import { queryAuditLogsSchema } from "../../shared/validations/index.js";

export class AuditController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = queryAuditLogsSchema.parse(req.query);
      const result = await auditService.listLogs(req.hotelId!, filters);
      return res.status(200).json({
        success: true,
        data: result.data,
        pagination: result.pagination,
      });
    } catch (err) {
      return next(err);
    }
  }
}

export const auditController = new AuditController();
