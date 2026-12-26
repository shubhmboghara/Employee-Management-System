import { Router } from "express"
import { requirePermission } from "../middleware/auth.middleware.js"
import { controller } from "../controllers/controller.js"
import { deleteDraftSalaryService } from "../services/salary.service.js"
import * as salary from "../controllers/salary.controller.js"
const router = Router()
router.post("/salary", requirePermission("salary"), salary.generateSalaryController)
router.patch("/salary/:id", requirePermission("salary"), salary.paidController)
router.delete("/salary/:id", requirePermission("salary"), controller(deleteDraftSalaryService))
router.get("/salary/:id/slip", salary.slipController)
export default router
