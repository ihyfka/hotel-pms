import { Router } from "express";
import { auditController } from "./audit.controller.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";

const router = Router();

router.get(
  "/audit",
  authenticate,
  authorize(["manager", "superadmin"]),
  auditController.list.bind(auditController),
);

export const auditRouter: Router = router;
