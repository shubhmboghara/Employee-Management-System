import { controller } from "./controller.js"
import * as auth from "../services/auth.service.js"
export const loginUserController = controller(auth.loginUserService, "email password")
export const refreshController = controller((body, user, id, file, cookie) =>
  auth.verifyService(cookie, true),
)
export const logoutController = controller(auth.logoutService)
export const changeController = controller(auth.changeService, "password currentPassword")
export const forgotController = controller(auth.forgotService, "email")
export const resetController = controller(auth.resetService, "email otp password")
