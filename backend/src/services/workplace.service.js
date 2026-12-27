import sharp from "sharp"
import { renderIdCard } from "../utils/idCard.js"
import { User, Settings, Notification } from "../models/index.js"
import { Asset, StaffRequest } from "../models/workplace.model.js"
import { transaction } from "../config/db.js"
import { isAdminPortal, hasPermission } from "../middleware/auth.middleware.js"
import { today, validDate } from "../utils/date.js"
import { check, found } from "../utils/check.js"
import { office } from "./employee.service.js"

const active = { active: true, employeeId: { $exists: true } }
const staff = (id) => User.findOne({ ...active, _id: id })
const fields = "employeeId name email designation image"
const notify = (employee, message) =>
  Notification.create({ employee, message, category: "workplace" })

export async function workplaceData(user) {
  const admin = isAdminPortal(user)
  if (admin && !hasPermission(user, "employees")) return {}
  const filter = admin ? {} : { employee: user.id }
  const directory = (query) => User.find({ ...active, ...query }).select(fields).populate("designation").lean()
  const [requests, assets, team, managers] = await Promise.all([
    StaffRequest.find(filter).populate("employee", "name employeeId").sort("-createdAt").lean(),
    Asset.find(filter).populate("employee", "name employeeId").sort("-createdAt").lean(),
    !admin && user.department ? directory({ department: user.department._id }) : [],
    !admin && user.manager ? directory({ _id: user.manager }) : [],
  ])
  if (admin) return { requests, assets }
  return { requests, assets, team, manager: managers[0] || null }
}

export async function companyService({ company, contactEmail }) {
  check(typeof company === "string" && company.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail), "Enter a company name and email")
  return Settings.findByIdAndUpdate("office", { company, contactEmail }, {
    upsert: true, runValidators: true, returnDocument: "after",
  })
}

export async function assignmentService({ manager, shiftStart, shiftEnd }, user, id) {
  return transaction(async () => {
    // Serialize changes so simultaneous manager edits cannot create a cycle.
    await Settings.updateOne({ _id: "office" }, { $inc: { teamRevision: 1 } }, { upsert: true })
    const member = found(await staff(id))
    const seen = new Set([member.id])
    let next = manager
    while (next) {
      check(/^[a-f\d]{24}$/i.test(next), "Invalid manager")
      const leader = found(await staff(next).select("manager"))
      check(!seen.has(leader.id), "A reporting relationship cannot form a loop")
      seen.add(leader.id)
      next = leader.manager
    }
    const time = /^([01]\d|2[0-3]):[0-5]\d$/
    if (shiftStart || shiftEnd)
      check(time.test(shiftStart) && time.test(shiftEnd) && shiftEnd > shiftStart, "Enter a daytime shift with both times")
    member.manager = manager || undefined
    member.shiftStart = shiftStart || undefined
    member.shiftEnd = shiftEnd || undefined
    await member.save()
    await notify(id, "Your team or shift details changed. Check My Team.")
    return { updated: true }
  })
}

export async function schedule(employee, entry) {
  const settings = await office()
  const member = await User.findById(employee).select("shiftStart shiftEnd")
  return {
    weeklyOff: settings.weeklyOff,
    startTime: entry?.scheduledStart || member?.shiftStart || settings.startTime,
    endTime: entry?.scheduledEnd || member?.shiftEnd || settings.endTime,
  }
}

export async function submitRequest({ kind, date, reason }, user) {
  check(validDate(date) && date >= today(), "Choose today or a future date")
  check(typeof reason === "string" && reason.trim(), "Enter a reason")
  return StaffRequest.create({ employee: user.id, kind, date, reason, openKey: [user.id, kind, date].join("/") })
}

export async function reviewRequest({ status, response }, user, id) {
  const admin = isAdminPortal(user)
  if (admin) {
    check(hasPermission(user, "employees"), "Permission denied", 403)
    check(["Approved", "Rejected"].includes(status), "Invalid decision")
    check(typeof response === "string" && response.trim() && response.length <= 500, "Enter a response")
  } else check(status === "Cancelled", "Only pending requests can be cancelled", 403)
  return transaction(async () => {
    const employee = admin ? { $ne: user.id } : user.id
    const request = await StaffRequest.findOneAndUpdate(
      { _id: id, employee, status: "Pending" },
      { $set: admin ? { status, response, reviewer: user.name } : { status }, $unset: { openKey: 1 } },
      { returnDocument: "after" },
    )
    check(request, "Pending request unavailable", 409)
    if (admin) await notify(request.employee, request.kind + " · " + request.date + " · " + status)
    return request
  })
}

export async function assignAsset({ employee, name, tag }) {
  check(typeof tag === "string" && tag.trim() && tag.length <= 60, "Enter a valid asset tag")
  return transaction(async () => {
    found(await staff(employee))
    const activeTag = tag.trim().toUpperCase()
    const asset = await Asset.create({ employee, name, tag: activeTag, activeTag })
    await notify(employee, "Equipment assigned · " + activeTag)
    return asset
  })
}

export async function returnAsset(body, user, id) {
  return transaction(async () => {
    const asset = found(await Asset.findOneAndUpdate(
      { _id: id, returnedAt: null },
      { $set: { returnedAt: new Date() }, $unset: { activeTag: 1 } },
      { returnDocument: "after" },
    ))
    await notify(asset.employee, "Equipment returned · " + asset.tag)
    return asset
  })
}

export async function idCard(body, user) {
  const member = found(await staff(user.id).select("+cardPhoto").populate("department designation"))
  const company = await office()
  check(member.image, "Upload a profile photo before downloading your ID card", 409)
  let photo = member.cardPhoto
  // Older accounts may have only an ImageKit URL.
  if (!photo) {
    try {
      const url = new URL(member.image)
      if (url.protocol === "https:" && url.hostname.endsWith(".imagekit.io")) {
        const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(3000) })
        const length = Number(response.headers.get("content-length"))
        if (response.ok && length > 0 && length <= 2097152)
          photo = await sharp(Buffer.from(await response.arrayBuffer())).resize(180, 180).jpeg().toBuffer()
      }
    } catch {
      photo = null
    }
  }
  check(photo, "Photo unavailable. Retry or replace your profile photo.", 409)
  return renderIdCard(member, company, photo)
}
