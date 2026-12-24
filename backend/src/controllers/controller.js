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
    if (body.email !== undefined)
      check(
        typeof body.email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email),
        "Invalid email",
      )
    if (body.employee !== undefined)
      check(
        typeof body.employee === "string" && /^[a-f0-9]{24}$/i.test(body.employee),
        "Invalid employee",
      )
    const result = await service(body, req.user, req.params.id, req.file, req.cookies[cookieName])
    if (result?.refreshToken) {
      res.cookie(cookieName, result.refreshToken, cookieOptions())
      delete result.refreshToken
    }
    if (["/logout", "/admin/logout", "/employee/logout"].includes(req.path))
      res.clearCookie(cookieName, cookieOptions())
    if (req.path === "/change-password") {
      res.clearCookie("adminRefreshToken", cookieOptions())
      res.clearCookie("refreshToken", cookieOptions())
    }
    res.status(status).json(new ApiResponse(status, result ?? null))
  })
