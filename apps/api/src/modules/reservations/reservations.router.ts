import { Router } from "express";
import { reservationsController } from "./reservations.controller.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { resolveHotelContext } from "../../middleware/hotelContext.js";

const router = Router();

//  public accountless guest endpoints
router.post(
  "/reservations/guest",
  resolveHotelContext,
  reservationsController.createGuestBooking.bind(reservationsController),
);
router.get(
  "/reservations/guest/lookup",
  resolveHotelContext,
  reservationsController.lookupGuestBooking.bind(reservationsController),
);
router.post(
  "/reservations/guest/cancel",
  resolveHotelContext,
  reservationsController.guestCancel.bind(reservationsController),
);
router.post(
  "/reservations/guest/reschedule",
  resolveHotelContext,
  reservationsController.guestReschedule.bind(reservationsController),
);

//  automatic/manual cron trigger (2am)
router.post(
  "/reservations/process-no-shows",
  resolveHotelContext,
  reservationsController.processNoShows.bind(reservationsController),
);

//  staff guests directory
router.get(
  "/guests",
  authenticate,
  authorize(["frontdesk", "manager", "superadmin"]),
  reservationsController.listGuests.bind(reservationsController),
);
router.get(
  "/guests/:id",
  authenticate,
  authorize(["frontdesk", "manager", "superadmin"]),
  reservationsController.getGuest.bind(reservationsController),
);

//  staff reservation lifecycle
router.get(
  "/reservations",
  authenticate,
  authorize(["frontdesk", "manager", "superadmin"]),
  reservationsController.list.bind(reservationsController),
);
router.get(
  "/reservations/:id",
  authenticate,
  authorize(["frontdesk", "manager", "superadmin"]),
  reservationsController.getById.bind(reservationsController),
);
router.post(
  "/reservations/walk-in",
  authenticate,
  authorize(["frontdesk", "manager"]),
  reservationsController.createWalkIn.bind(reservationsController),
);
router.post(
  "/reservations/:id/check-in",
  authenticate,
  authorize(["frontdesk", "manager"]),
  reservationsController.checkIn.bind(reservationsController),
);
router.post(
  "/reservations/:id/check-out",
  authenticate,
  authorize(["frontdesk", "manager"]),
  reservationsController.checkOut.bind(reservationsController),
);
router.post(
  "/reservations/:id/cancel",
  authenticate,
  authorize(["frontdesk", "manager"]),
  reservationsController.cancel.bind(reservationsController),
);
router.post(
  "/reservations/:id/no-show",
  authenticate,
  authorize(["frontdesk", "manager"]),
  reservationsController.markNoShow.bind(reservationsController),
);
router.post(
  "/reservations/:id/reschedule",
  authenticate,
  authorize(["frontdesk", "manager"]),
  reservationsController.reschedule.bind(reservationsController),
);

export const reservationsRouter: Router = router;
