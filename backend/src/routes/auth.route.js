import { Router } from "express"
import { rateLimit } from "express-rate-limit"
import * as auth from "../controllers/auth.controller.js"
import { verifyJwt, adminOnly, employeeOnly } from "../middleware/auth.middleware.js"
const router = Router()
router.use(
  rateLimit({ windowMs: 600000, limit: 60, message: { message: "Too many attempts. Try later." } }),
)
router.post("/login", auth.loginUserController)
router.post("/logout", verifyJwt, auth.logoutController)
router.post("/refresh-token", auth.refreshController)
router.post("/admin/login", auth.adminLoginController)
router.post("/admin/logout", verifyJwt, adminOnly, auth.adminLogoutController)
router.post("/admin/refresh-token", auth.adminRefreshController)
router.post("/employee/login", auth.employeeLoginController)
router.post("/employee/logout", verifyJwt, employeeOnly, auth.employeeLogoutController)
router.post("/employee/refresh-token", auth.employeeRefreshController)
router.post("/change-password", verifyJwt, auth.changeController)
router.post("/forgot-password", rateLimit({ windowMs: 600000, limit: 6 }), auth.forgotController)
router.post("/reset-password", rateLimit({ windowMs: 600000, limit: 12 }), auth.resetController)
export default router
