import { Router } from "express"
import multer from "multer"
import { controller } from "../controllers/controller.js"
import { employeeOnly, requirePermission } from "../middleware/auth.middleware.js"
import * as service from "../services/workflow.service.js"

const router = Router()
const upload = multer({ limits: { fileSize: 2097152, files: 1, fields: 2 } }).single("document")
router.patch(
  "/contact",
  employeeOnly,
  controller(service.contactService, "name relationship phone"),
)
router.post("/documents", employeeOnly, upload, controller(service.uploadService, "category", 201))
router.get(
  "/documents/:id",
  (req, res, next) => {
    res.set("Cache-Control", "private, no-store")
    next()
  },
  controller(service.fileService),
)
router.patch(
  "/documents/:id",
  requirePermission("employees"),
  controller(service.verifyFileService, "status version"),
)
router.post("/reviews", employeeOnly, controller(service.requestService, "reason", 201))
router.patch(
  "/reviews/:id",
  requirePermission("attendance", "leaves"),
  controller(service.reviewService, "status"),
)
export default router
