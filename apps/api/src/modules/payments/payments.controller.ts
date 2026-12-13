import { Request, Response, NextFunction } from "express";
import { paymentsService } from "./payments.service.js";
import {
  bachsCheckoutSchema,
  bachsWebhookSchema,
  createManualPaymentSchema,
  resolveNoRoomSchema,
} from "../../shared/validations/index.js";

export class PaymentsController {
  async listByReservation(req: Request, res: Response, next: NextFunction) {
    try {
      const payments = await paymentsService.listByReservation(
        req.hotelId!,
        String(req.params.reservationId),
      );
      return res.status(200).json({ success: true, data: payments });
    } catch (err) {
      return next(err);
    }
  }

  async createBachsCheckout(req: Request, res: Response, next: NextFunction) {
    try {
      const { reservationId } = bachsCheckoutSchema.parse(req.body);
      const session = await paymentsService.createBachsCheckout(
        req.hotelId!,
        reservationId,
      );
      return res.status(201).json({ success: true, data: session });
    } catch (err) {
      return next(err);
    }
  }

  async bachsWebhook(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = bachsWebhookSchema.parse(req.body);
      const rawBody =
        (req as any).rawBody || JSON.stringify(req.body);
      const sig = req.headers["x-bachs-signature"] as string | undefined;
      const result = await paymentsService.handleBachsWebhook(
        req.hotelId!,
        rawBody,
        sig,
        payload,
      );
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      return next(err);
    }
  }

  async recordManual(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createManualPaymentSchema.parse(req.body);
      const result = await paymentsService.recordManualPayment(
        req.hotelId!,
        input,
        { id: req.user!.id, role: req.user!.role },
      );
      return res.status(201).json({ success: true, data: result });
    } catch (err) {
      return next(err);
    }
  }

  async refund(req: Request, res: Response, next: NextFunction) {
    try {
      const reason =
        typeof req.body?.reason === "string" ? req.body.reason : undefined;
      const result = await paymentsService.refundPayment(
        req.hotelId!,
        String(req.params.id),
        reason,
        { id: req.user!.id, role: req.user!.role },
      );
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      return next(err);
    }
  }

  async resolveNoRoom(req: Request, res: Response, next: NextFunction) {
    try {
      const input = resolveNoRoomSchema.parse(req.body);
      const result = await paymentsService.resolveNoRoom(
        req.hotelId!,
        String(req.params.reservationId),
        input,
        { id: req.user!.id, role: req.user!.role },
      );
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      return next(err);
    }
  }
}

export const paymentsController = new PaymentsController();
