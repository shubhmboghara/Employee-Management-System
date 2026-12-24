import { verifyService } from "../services/auth.service.js"
import asyncHandler from "../utils/asyncHandler.js"
import { check } from "../utils/check.js"
export const verifyJwt = asyncHandler(async (req, res, next) => {
  req.user = await verifyService(req.headers.authorization?.replace(/^Bearer /, ""))
  next()
})
export const adminOnly = (req, res, next) => {
  check(req.user.role === "Admin", "Admin access required", 403)
  next()
}
export const employeeOnly = (req, res, next) => {
  check(req.user.role === "Employee", "Employee portal access only", 403)
  next()
}
