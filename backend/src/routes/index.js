import workplace from "./workplace.route.js"
import workflow from "./workflow.route.js"
import { Router } from "express"
import {
  verifyJwt,
  hasPermission,
  requirePermission,
  isAdminPortal,
} from "../middleware/auth.middleware.js"
import employees from "./employee.route.js"
import attendance from "./attendance.route.js"
import salary from "./salary.route.js"
import tasks from "./task.route.js"
import { controller } from "../controllers/controller.js"
import { getDashboardController } from "../controllers/dashboard.controller.js"
import { collections } from "../services/dashboard.service.js"
import { listRecords } from "../services/attendance.service.js"
import { noticeService, listNotifications, readService, readAllService } from "../services/notice.service.js"
import { Holiday, Announcement } from "../models/index.js"
import { settingsService, reportService } from "../services/report.service.js"
import { check } from "../utils/check.js"
const router = Router()
router.use(verifyJwt)
router.use(workplace, workflow, employees, attendance, salary, tasks)
router.get("/dashboard", getDashboardController)
router.get("/reports", requirePermission("reports"), controller(reportService))
router.patch(
  "/settings",
  requirePermission("settings"),
  controller(settingsService, "startTime endTime weeklyOff"),
)
for (const [path, Model] of Object.entries(collections)) {
  const perm = path === "balances" ? "leaves" : path
  router.get(
    "/" + path,
    controller((body, user) => {
      if (isAdminPortal(user))
        check(
          hasPermission(user, perm) || (path !== "balances" && hasPermission(user, "reports")),
          "Permission denied",
          403,
        )
      return listRecords(Model, user)
    }),
  )
}
router.get("/notifications", controller(listNotifications))
router.patch("/notifications/read-all", controller(readAllService))
router.patch("/notifications/:id", controller(readService))
for (const [path, Model] of [
  ["/holidays", Holiday],
  ["/announcements", Announcement],
]) {
  const service = noticeService(Model)
  router.get(path, controller(service.list))
  router.post(
    path,
    requirePermission("notices"),
    controller(service.save, Model === Holiday ? "title date" : "title message", 201),
  )
  router.patch(path + "/:id", requirePermission("notices"), controller(service.save))
  router.delete(path + "/:id", requirePermission("notices"), controller(service.remove))
}
export default router
