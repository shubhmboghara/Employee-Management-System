import { Router } from "express"
import { requirePermission } from "../middleware/auth.middleware.js"
import * as actions from "../controllers/attendance.controller.js"
const router = Router()
router.post("/attendance/check-in", actions.checkInController)
router.post("/attendance/check-out", actions.checkOutController)
router.post("/attendance", requirePermission("attendance"), actions.correctionController)
router.post("/leaves", actions.applyController)
router.patch("/leaves/:id", actions.decideController)
router.patch("/balances/:id", requirePermission("leaves"), actions.balanceController)
export default router
