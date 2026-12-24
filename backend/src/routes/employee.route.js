import { Router } from "express"
import multer from "multer"
import { adminOnly } from "../middleware/auth.middleware.js"
import { Department, Designation } from "../models/index.js"
import { directoryService } from "../services/employee.service.js"
import { controller } from "../controllers/controller.js"
import * as employees from "../controllers/employee.controller.js"
const router = Router()
const upload = multer({ limits: { fileSize: 2097152, files: 1, fields: 0 } }).single("photo")
router.patch("/profile", employees.profileController)
router.post("/profile/photo", upload, employees.photoController)
router.get("/employees", adminOnly, employees.getAllEmployeesController)
router.post("/employees", adminOnly, employees.createEmployeeController)
router.patch("/employees/:id", adminOnly, employees.updateEmployeeController)
router.post("/employees/:id/photo", adminOnly, upload, employees.photoController)
for (const [key, Model] of [
  ["department", Department],
  ["designation", Designation],
]) {
  const path = "/" + key + "s"
  const service = directoryService(Model, key)
  router.get(path, adminOnly, controller(service.list))
  router.post(path, adminOnly, controller(service.create, "name", 201))
  router.patch(path + "/:id", adminOnly, controller(service.update, "name"))
  router.delete(path + "/:id", adminOnly, controller(service.remove))
}
export default router
