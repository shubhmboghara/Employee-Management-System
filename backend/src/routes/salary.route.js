import { Router } from "express"
import { requirePermission } from "../middleware/auth.middleware.js"
import * as salary from "../controllers/salary.controller.js"
const router = Router()
router.post("/salary", requirePermission("salary"), salary.generateSalaryController)
router.patch("/salary/:id", requirePermission("salary"), salary.paidController)
router.get("/salary/:id/slip", salary.slipController)
export default router
