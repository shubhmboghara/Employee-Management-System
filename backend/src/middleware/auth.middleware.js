import { verifyService } from "../services/auth.service.js"
import asyncHandler from "../utils/asyncHandler.js"
import { check } from "../utils/check.js"
export const verifyJwt = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || ""
  const match = header.match(/^Bearer\s+(.+)$/i)
  req.user = await verifyService(match?.[1] || "")
  next()
})
export const isDualEmployee = (user) => Boolean(user?.employeeId && !user?.isSuperAdmin)
export const canAccessEmployeePortal = (user) =>
  user?.role === "Employee" || (user?.role === "Admin" && isDualEmployee(user))
export const isAdminPortal = (user) => user?.role === "Admin" && user?.portal !== "employee"
export const adminOnly = (req, res, next) => {
  check(isAdminPortal(req.user), "Admin access required", 403)
  next()
}
export const hasPermission = (user, permission) =>
  isAdminPortal(user) &&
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
    isAdminPortal(req.user) && req.user.isSuperAdmin === true,
    "Super admin access required",
    403,
  )
  next()
}
export const employeeOnly = (req, res, next) => {
  check(
    canAccessEmployeePortal(req.user) &&
      (req.user.role === "Employee" || req.user.portal === "employee"),
    "Employee portal access only",
    403,
  )
  next()
}
