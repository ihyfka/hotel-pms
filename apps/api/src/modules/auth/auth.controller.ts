import { Request, Response, NextFunction } from "express";
import { authService } from "./auth.service.js";
import {
  acceptInviteSchema,
  createInviteSchema,
  loginSchema,
  logoutSchema,
  refreshSessionSchema,
  updateWorkerSchema,
} from "../../shared/validations/index.js";

export class AuthController {
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const input = loginSchema.parse(req.body);
      const hotelId = input.hotelId || req.hotelId!;
      const result = await authService.login(input, hotelId);
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      return next(err);
    }
  }

  async me(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await authService.getCurrentUser(req.user!.id, req.hotelId!);
      return res.status(200).json({ success: true, data: { user } });
    } catch (err) {
      return next(err);
    }
  }

  async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const input = refreshSessionSchema.parse(req.body);
      const result = await authService.refreshSession(input.refreshToken);
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      return next(err);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const input = logoutSchema.parse(req.body ?? {});
      await authService.logout(input.refreshToken);
      return res.status(200).json({ success: true });
    } catch (err) {
      return next(err);
    }
  }

  async createInvite(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createInviteSchema.parse(req.body);
      const result = await authService.createInvite(req.hotelId!, input, {
        id: req.user!.id,
        role: req.user!.role,
      });
      return res.status(201).json({ success: true, data: result });
    } catch (err) {
      return next(err);
    }
  }

  async previewInvite(req: Request, res: Response, next: NextFunction) {
    try {
      const invite = await authService.previewInvite(String(req.params.token));
      return res.status(200).json({ success: true, data: invite });
    } catch (err) {
      return next(err);
    }
  }

  async acceptInvite(req: Request, res: Response, next: NextFunction) {
    try {
      const input = acceptInviteSchema.parse(req.body);
      const result = await authService.acceptInvite(input);
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      return next(err);
    }
  }

  async listWorkers(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.listWorkers(req.hotelId!);
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      return next(err);
    }
  }

  async updateWorker(req: Request, res: Response, next: NextFunction) {
    try {
      const input = updateWorkerSchema.parse(req.body);
      const updated = await authService.updateWorker(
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
}

export const authController = new AuthController();
