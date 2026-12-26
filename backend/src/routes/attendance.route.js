import { Router } from "express"
import { requirePermission } from "../middleware/auth.middleware.js"
import { controller } from "../controllers/controller.js"
import * as actions from "../controllers/attendance.controller.js"
import {
  requestLeaveCancelService,
  decideLeaveCancelService,
} from "../services/attendance.service.js"
import {
  listRegularizationsService,
  createRegularizationService,
  decideRegularizationService,
} from "../services/regularization.service.js"
const router = Router()
router.post("/attendance/check-in", actions.checkInController)
router.post("/attendance/check-out", actions.checkOutController)
router.post("/attendance", requirePermission("attendance"), actions.correctionController)
router.get(
  "/regularizations",
  (req, res, next) =>
    req.user.role === "Admin" ? requirePermission("attendance", "reports")(req, res, next) : next(),
  controller(listRegularizationsService),
)
router.post(
  "/regularizations",
  controller(createRegularizationService, "date requestType reason", 201),
)
router.patch(
  "/regularizations/:id",
  requirePermission("attendance"),
  controller(decideRegularizationService, "status"),
)
router.post("/leaves", actions.applyController)
router.patch("/leaves/:id/cancel-request", controller(requestLeaveCancelService, "reason"))
router.patch(
  "/leaves/:id/cancel-decision",
  requirePermission("leaves"),
  controller(decideLeaveCancelService, "status"),
)
router.patch("/leaves/:id", actions.decideController)
router.patch("/balances/:id", requirePermission("leaves"), actions.balanceController)
export default router
