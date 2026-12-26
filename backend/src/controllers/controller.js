import asyncHandler from "../utils/asyncHandler.js"
import ApiResponse from "../utils/ApiResponse.js"
import { check } from "../utils/check.js"
import cookieOptions from "../utils/cookieOptions.js"
export const controller = (service, required = "", status = 200, cookieName = "refreshToken") =>
  asyncHandler(async (req, res) => {
    const body = req.body ?? {}
    check(typeof body === "object" && body !== null && !Array.isArray(body), "Invalid body")
    for (const value of Object.values(body))
      check(["number", "string", "boolean"].includes(typeof value))
    for (const key of required.split(" ").filter(Boolean))
      check(String(body[key] ?? "").trim(), key + " is required")
    if (req.params.id) check(/^[a-f\d]{24}$/i.test(req.params.id), "Invalid ID")
    if (body.email !== undefined) {
      check(typeof body.email === "string", "Invalid email")
      body.email = body.email.trim()
      check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email), "Invalid email")
    }
    if (body.employee !== undefined)
      check(
        typeof body.employee === "string" && /^[a-f0-9]{24}$/i.test(body.employee),
        "Invalid employee",
      )
    const incomingCookie =
      cookieName === "auto"
        ? req.cookies?.adminRefreshToken || req.cookies?.refreshToken
        : req.cookies?.[cookieName]
    const result = await service(body, req.user, req.params.id, req.file, incomingCookie)
    const targetCookie =
      cookieName === "auto"
        ? (result?.portal || req.user?.portal) === "employee"
          ? "refreshToken"
          : (result?.user?.role || req.user?.role) === "Admin"
            ? "adminRefreshToken"
            : "refreshToken"
        : cookieName
    if (result?.refreshToken) {
      res.cookie(targetCookie, result.refreshToken, cookieOptions())
      delete result.refreshToken
    }
    const cleanPath = req.path.toLowerCase().replace(/\/+$/, "")
    if (["/logout", "/admin/logout", "/employee/logout"].includes(cleanPath))
      res.clearCookie(targetCookie, cookieOptions())
    if (cleanPath === "/change-password") {
      const roleCookie =
        req.user?.portal === "employee" || req.user?.role !== "Admin"
          ? "refreshToken"
          : "adminRefreshToken"
      res.clearCookie(roleCookie, cookieOptions())
    }
    res.status(status).json(new ApiResponse(status, result ?? null))
  })
