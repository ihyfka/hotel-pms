import { Router } from "express";
import { roomsController } from "./rooms.controller.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { resolveHotelContext } from "../../middleware/hotelContext.js";

const router = Router();

// public + staff tier & dynamic availability endpoints
router.get(
  "/rooms/tiers",
  resolveHotelContext,
  roomsController.listTiers.bind(roomsController),
);
router.get(
  "/rooms/availability",
  resolveHotelContext,
  roomsController.getAvailability.bind(roomsController),
);

// manager tier pricing/details edit
router.patch(
  "/rooms/tiers/:id",
  authenticate,
  authorize(["manager"]),
  roomsController.updateTier.bind(roomsController),
);

// staff room inventory & orthogonal status endpoints
router.get(
  "/rooms",
  authenticate,
  authorize(["frontdesk", "manager", "superadmin"]),
  roomsController.listRooms.bind(roomsController),
);
router.get(
  "/rooms/:id",
  authenticate,
  authorize(["frontdesk", "manager", "superadmin"]),
  roomsController.getRoom.bind(roomsController),
);
router.patch(
  "/rooms/:id/housekeeping",
  authenticate,
  authorize(["frontdesk", "manager"]),
  roomsController.updateHousekeeping.bind(roomsController),
);
router.patch(
  "/rooms/:id/block",
  authenticate,
  authorize(["manager"]),
  roomsController.updateBlock.bind(roomsController),
);

export const roomsRouter: Router = router;
