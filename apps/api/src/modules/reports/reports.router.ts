import { Router } from "express";
import { reportsController } from "./reports.controller.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";

const router = Router();

router.get(
  "/reports/shift-summary",
  authenticate,
  authorize(["frontdesk", "manager"]),
  reportsController.shiftSummary.bind(reportsController),
);
router.post(
  "/reports/shift-summary/notes",
  authenticate,
  authorize(["frontdesk", "manager"]),
  reportsController.addHandoverNote.bind(reportsController),
);
router.get(
  "/reports/executive",
  authenticate,
  authorize(["manager"]),
  reportsController.executive.bind(reportsController),
);

export const reportsRouter: Router = router;
