import { Router } from "express";
import { allocationsController } from "./allocations.controller.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";

const router = Router();

router.post(
  "/allocations",
  authenticate,
  authorize(["frontdesk", "manager"]),
  allocationsController.allocate.bind(allocationsController),
);
router.post(
  "/allocations/reassign",
  authenticate,
  authorize(["frontdesk", "manager"]),
  allocationsController.reassign.bind(allocationsController),
);

export const allocationsRouter: Router = router;
