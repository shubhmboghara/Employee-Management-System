import { controller } from "./controller.js"
import * as auth from "../services/auth.service.js"
export const loginUserController = controller(auth.loginUserService, "email password", 200, "auto")
export const refreshController = controller(
  (body, user, id, file, cookie) => auth.verifyService(cookie, true),
  "",
  200,
  "auto",
)
export const logoutController = controller(auth.logoutService, "", 200, "auto")
export const adminLoginController = controller(
  (body) => auth.loginUserService(body, "Admin"),
  "email password",
  200,
  "adminRefreshToken",
)
export const adminRefreshController = controller(
  (body, user, id, file, cookie) => auth.verifyService(cookie, true, "Admin"),
  "",
  200,
  "adminRefreshToken",
)
export const adminLogoutController = controller(auth.logoutService, "", 200, "adminRefreshToken")
export const employeeLoginController = controller(
  (body) => auth.loginUserService(body, "Employee"),
  "email password",
  200,
  "refreshToken",
)
export const employeeRefreshController = controller(
  (body, user, id, file, cookie) => auth.verifyService(cookie, true, "Employee"),
  "",
  200,
  "refreshToken",
)
export const employeeLogoutController = controller(auth.logoutService, "", 200, "refreshToken")
export const changeController = controller(auth.changeService, "password currentPassword")
export const forgotController = controller(auth.forgotService, "email")
export const resetController = controller(auth.resetService, "email otp password")
