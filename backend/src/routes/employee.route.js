import { Router } from "express"
import multer from "multer"
import { superAdminOnly, requirePermission } from "../middleware/auth.middleware.js"
import { Department, Designation } from "../models/index.js"
import { directoryService } from "../services/employee.service.js"
import { controller } from "../controllers/controller.js"
import * as employees from "../controllers/employee.controller.js"
const router = Router()
const upload = multer({ limits: { fileSize: 2097152, files: 1, fields: 0 } }).single("photo")
router.patch("/profile", employees.profileController)
router.post("/profile/photo", upload, employees.photoController)
router.get("/admins", superAdminOnly, employees.getAdminsController)
router.patch("/admins/:id/permissions", superAdminOnly, employees.updateAdminPermissionsController)
router.patch("/admins/:id/demote", superAdminOnly, employees.demoteAdminController)
router.get("/employees", requirePermission("employees"), employees.getAllEmployeesController)
router.post("/employees", requirePermission("employees"), employees.createEmployeeController)
router.patch("/employees/:id", requirePermission("employees"), employees.updateEmployeeController)
router.patch("/employees/:id/promote", superAdminOnly, employees.promoteEmployeeController)
router.post("/employees/:id/invite", requirePermission("employees"), employees.resendInviteController)
router.post("/employees/:id/photo", requirePermission("employees"), upload, employees.photoController)
for (const [key, Model] of [
  ["department", Department],
  ["designation", Designation],
]) {
  const path = "/" + key + "s"
  const service = directoryService(Model, key)
  router.get(
    path,
    requirePermission("directory", "employees", "attendance", "reports"),
    controller(service.list),
  )
  router.post(path, requirePermission("directory"), controller(service.create, "name", 201))
  router.patch(path + "/:id", requirePermission("directory"), controller(service.update, "name"))
  router.delete(path + "/:id", requirePermission("directory"), controller(service.remove))
}
export default router
