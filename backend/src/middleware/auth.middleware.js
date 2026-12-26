import { verifyService } from "../services/auth.service.js"
import asyncHandler from "../utils/asyncHandler.js"
import { check } from "../utils/check.js"
export const verifyJwt = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || ""
  const match = header.match(/^Bearer\s+(.+)$/i)
  req.user = await verifyService(match?.[1] || "")
  next()
})
export const adminOnly = (req, res, next) => {
  check(req.user.role === "Admin", "Admin access required", 403)
  next()
}
export const hasPermission = (user, permission) =>
  user.role === "Admin" &&
  (user.isSuperAdmin === true || (user.permissions || []).includes(permission))
export const requirePermission = (...permissions) => (req, res, next) => {
  check(
    permissions.some((permission) => hasPermission(req.user, permission)),
    "Permission denied",
    403,
  )
  next()
}
export const superAdminOnly = (req, res, next) => {
  check(
    req.user.role === "Admin" && req.user.isSuperAdmin === true,
    "Super admin access required",
    403,
  )
  next()
}
export const employeeOnly = (req, res, next) => {
  check(req.user.role === "Employee", "Employee portal access only", 403)
  next()
}
