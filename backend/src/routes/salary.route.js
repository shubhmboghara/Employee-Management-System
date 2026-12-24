import { Router } from "express"
import { adminOnly } from "../middleware/auth.middleware.js"
import * as salary from "../controllers/salary.controller.js"
const router = Router()
router.post("/salary", adminOnly, salary.generateSalaryController)
router.patch("/salary/:id", adminOnly, salary.paidController)
router.get("/salary/:id/slip", salary.slipController)
export default router
