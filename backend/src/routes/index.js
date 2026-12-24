import { Router } from "express"
import { verifyJwt, adminOnly } from "../middleware/auth.middleware.js"
import employees from "./employee.route.js"
import attendance from "./attendance.route.js"
import salary from "./salary.route.js"
import tasks from "./task.route.js"
import { controller } from "../controllers/controller.js"
import { getDashboardController } from "../controllers/dashboard.controller.js"
import { collections } from "../services/dashboard.service.js"
import { listRecords } from "../services/attendance.service.js"
import { noticeService, listNotifications, readService } from "../services/notice.service.js"
import { Holiday, Announcement } from "../models/index.js"
import { settingsService, reportService } from "../services/report.service.js"
const router = Router()
router.use(verifyJwt)
router.use(employees, attendance, salary, tasks)
router.get("/dashboard", getDashboardController)
router.get("/reports", adminOnly, controller(reportService))
router.patch("/settings", adminOnly, controller(settingsService, "startTime endTime weeklyOff"))
for (const [path, Model] of Object.entries(collections)) {
  router.get(
    "/" + path,
    controller((body, user) => listRecords(Model, user)),
  )
}
router.get("/notifications", controller(listNotifications))
router.patch("/notifications/:id", controller(readService))
for (const [path, Model] of [
  ["/holidays", Holiday],
  ["/announcements", Announcement],
]) {
  const service = noticeService(Model)
  router.get(path, controller(service.list))
  router.post(
    path,
    adminOnly,
    controller(service.save, Model === Holiday ? "title date" : "title message", 201),
  )
  router.patch(path + "/:id", adminOnly, controller(service.save))
  router.delete(path + "/:id", adminOnly, controller(service.remove))
}
export default router
