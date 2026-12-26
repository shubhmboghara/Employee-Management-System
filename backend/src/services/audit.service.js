import { AuditLog } from "../models/index.js"
import { check } from "../utils/check.js"
const SECRET_KEYS = /password|session|token|secret|otp|digest|content|buffer|authorization/i
const sanitizeValue = (value) => {
  if (value === undefined || value === null || value === "") return null
  if (value instanceof Date) return value.toISOString()
  if (Array.isArray(value)) return value.map((v) => sanitizeValue(v)).join(", ")
  if (typeof value === "object") {
    if (value.name) return String(value.name).slice(0, 200)
    if (value._id) return String(value._id)
    return "[updated]"
  }
  if (typeof value === "boolean" || typeof value === "number") return value
  return String(value).slice(0, 200)
}
export const sanitizeChanges = (changes = []) =>
  changes
    .filter((c) => c && c.field && !SECRET_KEYS.test(String(c.field)))
    .map((c) => ({
      field: String(c.field).slice(0, 100),
      from: sanitizeValue(c.from),
      to: sanitizeValue(c.to),
    }))
    .filter((c) => c.from !== c.to)
export const recordAudit = async ({
  actor,
  action,
  module,
  targetType = "",
  targetId = "",
  targetLabel = "",
  summary,
  changes = [],
}) => {
  const actorRole = actor?.isSuperAdmin ? "Super Admin" : actor?.role || "System"
  return AuditLog.create({
    actor: actor?._id || actor?.id || undefined,
    actorName: String(actor?.name || "System").slice(0, 200),
    actorRole,
    action: String(action || "").slice(0, 200),
    module: String(module || "system").slice(0, 60),
    targetType: String(targetType || "").slice(0, 60),
    targetId: String(targetId || "").slice(0, 60),
    targetLabel: String(targetLabel || "").slice(0, 300),
    summary: String(summary || action || "").slice(0, 500),
    changes: sanitizeChanges(changes),
  })
}
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
export const listAuditLogsService = async (query = {}) => {
  const filter = {}
  if (query.module && typeof query.module === "string" && query.module.trim())
    filter.module = query.module.trim()
  if (query.action && typeof query.action === "string" && query.action.trim())
    filter.action = new RegExp(escapeRegex(query.action.trim()), "i")
  if (query.from || query.to) {
    filter.createdAt = {}
    if (query.from && /^\d{4}-\d{2}-\d{2}$/.test(query.from))
      filter.createdAt.$gte = new Date(query.from + "T00:00:00+05:30")
    if (query.to && /^\d{4}-\d{2}-\d{2}$/.test(query.to))
      filter.createdAt.$lte = new Date(query.to + "T23:59:59.999+05:30")
    if (!Object.keys(filter.createdAt).length) delete filter.createdAt
  }
  if (query.q && typeof query.q === "string" && query.q.trim()) {
    const rx = new RegExp(escapeRegex(query.q.trim()), "i")
    filter.$or = [{ actorName: rx }, { action: rx }, { summary: rx }, { targetLabel: rx }]
  }
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 50))
  const page = Math.max(0, Number(query.page) || 0)
  check(Number.isInteger(limit) && Number.isInteger(page), "Invalid pagination")
  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(page * limit)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ])
  return { items, total, page, limit }
}
