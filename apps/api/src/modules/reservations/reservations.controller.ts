import { Request, Response, NextFunction } from "express";
import { env } from "../../config/env.js";
import { AppError } from "../../shared/errors/AppError.js";
import { ErrorCodes } from "../../shared/errors/errorCodes.js";
import { reservationsService } from "./reservations.service.js";
import {
  cancelReservationSchema,
  checkInSchema,
  guestBookingSchema,
  guestLookupSchema,
  guestRescheduleSchema,
  queryReservationsSchema,
  staffRescheduleSchema,
  walkInReservationSchema,
} from "../../shared/validations/index.js";

export class ReservationsController {
  // public guest portal
  async createGuestBooking(req: Request, res: Response, next: NextFunction) {
    try {
      const input = guestBookingSchema.parse(req.body);
      const result = await reservationsService.createGuestBooking(
        req.hotelId!,
        input,
      );
      return res.status(201).json({ success: true, data: result });
    } catch (err) {
      return next(err);
    }
  }

  async lookupGuestBooking(req: Request, res: Response, next: NextFunction) {
    try {
      const { reservationNumber, contact } = guestLookupSchema.parse(req.query);
      const reservation = await reservationsService.lookupGuestBooking(
        req.hotelId!,
        reservationNumber,
        contact,
      );
      return res.status(200).json({ success: true, data: reservation });
    } catch (err) {
      return next(err);
    }
  }

  async guestCancel(req: Request, res: Response, next: NextFunction) {
    try {
      const { reservationNumber, contact } = guestLookupSchema.parse(req.body);
      const reason =
        typeof req.body.reason === "string" ? req.body.reason : undefined;
      const result = await reservationsService.guestCancelBooking(
        req.hotelId!,
        reservationNumber,
        contact,
        reason,
      );
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      return next(err);
    }
  }

  async guestReschedule(req: Request, res: Response, next: NextFunction) {
    try {
      const input = guestRescheduleSchema.parse(req.body);
      const result = await reservationsService.guestRescheduleBooking(
        req.hotelId!,
        input,
      );
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      return next(err);
    }
  }

  // staff operations
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = queryReservationsSchema.parse(req.query);
      const result = await reservationsService.listReservations(
        req.hotelId!,
        filters,
      );
      return res.status(200).json({
        success: true,
        data: result.data,
        pagination: result.pagination,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const reservation = await reservationsService.getReservation(
        req.hotelId!,
        String(req.params.id),
      );
      return res.status(200).json({ success: true, data: reservation });
    } catch (err) {
      return next(err);
    }
  }

  async listGuests(req: Request, res: Response, next: NextFunction) {
    try {
      const guests = await reservationsService.listGuests(req.hotelId!);
      return res.status(200).json({ success: true, data: guests });
    } catch (err) {
      return next(err);
    }
  }

  async getGuest(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await reservationsService.getGuest(
        req.hotelId!,
        String(req.params.id),
      );
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      return next(err);
    }
  }

  async createWalkIn(req: Request, res: Response, next: NextFunction) {
    try {
      const input = walkInReservationSchema.parse(req.body);
      const reservation = await reservationsService.createWalkIn(
        req.hotelId!,
        input,
        { id: req.user!.id, role: req.user!.role },
      );
      return res.status(201).json({ success: true, data: reservation });
    } catch (err) {
      return next(err);
    }
  }

  async checkIn(req: Request, res: Response, next: NextFunction) {
    try {
      const input = checkInSchema.parse(req.body ?? {});
      const reservation = await reservationsService.checkIn(
        req.hotelId!,
        String(req.params.id),
        input,
        { id: req.user!.id, role: req.user!.role },
      );
      return res.status(200).json({ success: true, data: reservation });
    } catch (err) {
      return next(err);
    }
  }

  async checkOut(req: Request, res: Response, next: NextFunction) {
    try {
      const reservation = await reservationsService.checkOut(
        req.hotelId!,
        String(req.params.id),
        { id: req.user!.id, role: req.user!.role },
      );
      return res.status(200).json({ success: true, data: reservation });
    } catch (err) {
      return next(err);
    }
  }

  async cancel(req: Request, res: Response, next: NextFunction) {
    try {
      const { reason } = cancelReservationSchema.parse(req.body ?? {});
      const reservation = await reservationsService.cancelReservation(
        req.hotelId!,
        String(req.params.id),
        reason,
        { id: req.user!.id, role: req.user!.role },
      );
      return res.status(200).json({ success: true, data: reservation });
    } catch (err) {
      return next(err);
    }
  }

  async markNoShow(req: Request, res: Response, next: NextFunction) {
    try {
      const reservation = await reservationsService.markNoShow(
        req.hotelId!,
        String(req.params.id),
        { id: req.user!.id, role: req.user!.role },
      );
      return res.status(200).json({ success: true, data: reservation });
    } catch (err) {
      return next(err);
    }
  }

  async reschedule(req: Request, res: Response, next: NextFunction) {
    try {
      const input = staffRescheduleSchema.parse(req.body);
      const result = await reservationsService.rescheduleReservation(
        req.hotelId!,
        String(req.params.id),
        input,
        { id: req.user!.id, role: req.user!.role },
      );
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      return next(err);
    }
  }

  async processNoShows(req: Request, res: Response, next: NextFunction) {
    try {
      const cronHeader = req.headers["x-cron-secret"];
      const isCronAuthorized =
        typeof cronHeader === "string" && cronHeader === env.CRON_SECRET;

      if (!isCronAuthorized && !req.user) {
        return next(
          AppError.unauthorized(
            "Valid cron secret or staff authentication required",
            ErrorCodes.UNAUTHORIZED,
          ),
        );
      }

      const actor = req.user
        ? { id: req.user.id, role: req.user.role }
        : { id: null, role: "system_cron" };

      const result = await reservationsService.processNoShows(
        req.hotelId!,
        actor,
      );
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      return next(err);
    }
  }
}

export const reservationsController = new ReservationsController();
