import { Router } from "express"
import { rateLimit } from "express-rate-limit"
import * as auth from "../controllers/auth.controller.js"
import { verifyJwt, adminOnly, employeeOnly } from "../middleware/auth.middleware.js"
const router = Router()
const limitBody = (message = "Too many attempts. Try later.") => ({
  success: false,
  statusCode: 429,
  message,
})
const loginLimiter = rateLimit({ windowMs: 600000, limit: 30, message: limitBody() })
router.use(rateLimit({ windowMs: 600000, limit: 60, message: limitBody() }))
router.post("/login", loginLimiter, auth.loginUserController)
router.post("/logout", verifyJwt, auth.logoutController)
router.post("/refresh-token", auth.refreshController)
router.post("/admin/login", loginLimiter, auth.adminLoginController)
router.post("/admin/logout", verifyJwt, adminOnly, auth.adminLogoutController)
router.post("/admin/refresh-token", auth.adminRefreshController)
router.post("/employee/login", loginLimiter, auth.employeeLoginController)
router.post("/employee/logout", verifyJwt, employeeOnly, auth.employeeLogoutController)
router.post("/employee/refresh-token", auth.employeeRefreshController)
router.post("/change-password", verifyJwt, auth.changeController)
router.post(
  "/forgot-password",
  rateLimit({ windowMs: 600000, limit: 6, message: limitBody() }),
  auth.forgotController,
)
router.post(
  "/reset-password",
  rateLimit({ windowMs: 600000, limit: 12, message: limitBody() }),
  auth.resetController,
)
export default router
