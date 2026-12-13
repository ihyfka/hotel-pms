import { Router } from "express";
import { roomIssuesController } from "./roomIssues.controller.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";

const router = Router();

router.get(
  "/room-issues",
  authenticate,
  authorize(["frontdesk", "manager", "superadmin"]),
  roomIssuesController.list.bind(roomIssuesController),
);
router.post(
  "/room-issues",
  authenticate,
  authorize(["frontdesk", "manager"]),
  roomIssuesController.create.bind(roomIssuesController),
);
router.patch(
  "/room-issues/:id/resolve",
  authenticate,
  authorize(["frontdesk", "manager"]),
  roomIssuesController.resolve.bind(roomIssuesController),
);

export const roomIssuesRouter: Router = router;
