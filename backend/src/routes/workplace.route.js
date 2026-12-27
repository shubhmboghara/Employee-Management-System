import { Router } from "express"
import { controller } from "../controllers/controller.js"
import { employeeOnly, requirePermission } from "../middleware/auth.middleware.js"
import * as workplace from "../services/workplace.service.js"

const router = Router()
const manage = requirePermission("employees")
router.patch("/company", requirePermission("settings"), controller(workplace.companyService, "company contactEmail"))
router.patch("/assignments/:id", manage, controller(workplace.assignmentService))
router.get("/id-card", employeeOnly, controller(workplace.idCard))
router.post("/requests", employeeOnly, controller(workplace.submitRequest, "kind date reason", 201))
router.patch("/requests/:id", controller(workplace.reviewRequest, "status"))
router.post("/assets", manage, controller(workplace.assignAsset, "employee name tag", 201))
router.patch("/assets/:id", manage, controller(workplace.returnAsset))
export default router
