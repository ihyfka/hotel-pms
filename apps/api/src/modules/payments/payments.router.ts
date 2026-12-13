import { Router } from "express";
import { paymentsController } from "./payments.controller.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { resolveHotelContext } from "../../middleware/hotelContext.js";

const router = Router();

// public guest checkout with signed webhook
router.post(
  "/payments/bachs/checkout",
  resolveHotelContext,
  paymentsController.createBachsCheckout.bind(paymentsController),
);
router.post(
  "/payments/webhooks/bachs",
  resolveHotelContext,
  paymentsController.bachsWebhook.bind(paymentsController),
);

// staff payment ledger operations
router.get(
  "/payments/reservation/:reservationId",
  authenticate,
  authorize(["frontdesk", "manager", "superadmin"]),
  paymentsController.listByReservation.bind(paymentsController),
);
router.post(
  "/payments/manual",
  authenticate,
  authorize(["frontdesk", "manager"]),
  paymentsController.recordManual.bind(paymentsController),
);
router.post(
  "/payments/:id/refund",
  authenticate,
  authorize(["manager"]),
  paymentsController.refund.bind(paymentsController),
);
router.post(
  "/payments/resolve-no-room/:reservationId",
  authenticate,
  authorize(["manager"]),
  paymentsController.resolveNoRoom.bind(paymentsController),
);

export const paymentsRouter: Router = router;
