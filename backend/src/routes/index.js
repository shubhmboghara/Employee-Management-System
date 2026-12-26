import { Router } from "express"
import multer from "multer"
import { verifyJwt, hasPermission, requirePermission, superAdminOnly } from "../middleware/auth.middleware.js"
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
import {
  listDocumentsService,
  uploadDocumentService,
  getDocumentFileService,
  verifyDocumentService,
  deleteDocumentService,
} from "../services/document.service.js"
import {
  getOnboardingService,
  addOnboardingItemService,
  toggleOnboardingItemService,
  deleteOnboardingItemService,
} from "../services/onboarding.service.js"
import {
  listHistoryService,
  listAllRevisionsService,
  createSalaryRevisionService,
  listBalanceHistoryService,
} from "../services/history.service.js"
import { listAuditLogsService } from "../services/audit.service.js"
import asyncHandler from "../utils/asyncHandler.js"
import ApiResponse from "../utils/ApiResponse.js"
import { check } from "../utils/check.js"
const router = Router()
const docUpload = multer({ limits: { fileSize: 5242880, files: 1, fields: 10 } }).single("file")
const queryGet = (service, validateId = false) =>
  asyncHandler(async (req, res) => {
    if (validateId) check(/^[a-f\d]{24}$/i.test(req.params.id), "Invalid ID")
    const result = await service(req.query, req.user, req.params.id)
    res.status(200).json(new ApiResponse(200, result ?? null))
  })
router.use(verifyJwt)
router.use(employees, attendance, salary, tasks)
router.get("/dashboard", getDashboardController)
router.get("/reports", requirePermission("reports"), controller(reportService))
router.get("/audit-logs", superAdminOnly, queryGet(listAuditLogsService))
router.get("/documents", queryGet(listDocumentsService))
router.post("/documents", docUpload, controller(uploadDocumentService, "title category", 201))
router.get("/documents/:id/file", controller(getDocumentFileService))
router.patch("/documents/:id", requirePermission("employees"), controller(verifyDocumentService, "status"))
router.delete("/documents/:id", controller(deleteDocumentService))
router.get("/onboarding", queryGet(getOnboardingService))
router.post("/onboarding/:id/items", requirePermission("employees"), controller(addOnboardingItemService, "title", 201))
router.patch("/onboarding/items/:id", controller(toggleOnboardingItemService))
router.delete("/onboarding/items/:id", requirePermission("employees"), controller(deleteOnboardingItemService))
router.get("/employees/:id/history", queryGet(listHistoryService, true))
router.get("/profile/history", queryGet(listHistoryService))
router.get("/salary-revisions", queryGet(listAllRevisionsService))
router.post(
  "/employees/:id/salary-revisions",
  requirePermission("salary", "employees"),
  controller(createSalaryRevisionService, "newSalary reason", 201),
)
router.get(
  "/balance-history",
  (req, res, next) =>
    req.user.role === "Admin" ? requirePermission("leaves")(req, res, next) : next(),
  queryGet(listBalanceHistoryService),
)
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
      if (user.role === "Admin")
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
