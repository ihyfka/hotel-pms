import { Router } from "express";
import { authController } from "./auth.controller.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { resolveHotelContext } from "../../middleware/hotelContext.js";

const router = Router();

router.post(
  "/auth/login",
  resolveHotelContext,
  authController.login.bind(authController),
);
router.post("/auth/refresh", authController.refresh.bind(authController));
router.post("/auth/logout", authController.logout.bind(authController));
router.get("/auth/me", authenticate, authController.me.bind(authController));
router.get(
  "/auth/invites/:token",
  authController.previewInvite.bind(authController),
);
router.post(
  "/auth/accept-invite",
  authController.acceptInvite.bind(authController),
);

router.post(
  "/auth/invites",
  authenticate,
  authorize(["superadmin"]),
  authController.createInvite.bind(authController),
);
router.get(
  "/auth/workers",
  authenticate,
  authorize(["superadmin"]),
  authController.listWorkers.bind(authController),
);
router.patch(
  "/auth/workers/:id",
  authenticate,
  authorize(["superadmin"]),
  authController.updateWorker.bind(authController),
);

export const authRouter: Router = router;
