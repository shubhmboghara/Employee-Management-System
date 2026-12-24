import { Router } from "express"
import { rateLimit } from "express-rate-limit"
import * as auth from "../controllers/auth.controller.js"
import { verifyJwt } from "../middleware/auth.middleware.js"
const router = Router()
router.use(
  rateLimit({ windowMs: 600000, limit: 60, message: { message: "Too many attempts. Try later." } }),
)
router.post("/login", auth.loginUserController)
router.post("/logout", verifyJwt, auth.logoutController)
router.post("/refresh-token", auth.refreshController)
router.post("/change-password", verifyJwt, auth.changeController)
router.post("/forgot-password", rateLimit({ windowMs: 600000, limit: 6 }), auth.forgotController)
router.post("/reset-password", auth.resetController)
export default router
