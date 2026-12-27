import { schedule } from "./workplace.service.js"
import sharp from "sharp"
import { FileRecord, Review, Contact, Event } from "../models/workflow.model.js"
import { SalaryDraft } from "../models/salary.model.js"
import { Attendance, Leave, LeaveBalance, Notification, User } from "../models/index.js"
import { transaction } from "../config/db.js"
import { hasPermission, isAdminPortal } from "../middleware/auth.middleware.js"
import { today, validDate } from "../utils/date.js"
import { check, found, pick } from "../utils/check.js"
import { audit } from "./audit.service.js"

export async function workflowData(user) {
  const admin = isAdminPortal(user)
  const can = (key) => hasPermission(user, key)
  const scope = admin ? {} : { employee: user.id }
  const kinds = []
  if (!admin || can("attendance")) kinds.push("Attendance")
  if (!admin || can("leaves")) kinds.push("Leave cancellation")
  const data = {
    reviews: await Review.find({ ...scope, kind: { $in: kinds } })
      .populate("employee", "name employeeId")
      .sort("-createdAt"),
  }
  if (!admin || can("employees")) {
    data.documents = await FileRecord.find(scope).sort("-updatedAt")
    data.contacts = await Contact.find(scope)
    if (admin)
      data.staff = await User.find({ employeeId: { $exists: true, $ne: null } })
        .select("name employeeId phone verified active joiningDate address image")
        .sort("name")
  }
  if (can("leaves")) {
    if (!can("attendance") && !can("reports"))
      data.leaveDays = await Attendance.find({ status: "On Leave" }).select("employee leave date")
    data.team = await User.find({ active: true, employeeId: { $exists: true, $ne: null } })
      .select("name employeeId department joiningDate")
      .populate("department", "name")
  }
  const areas = []
  if (!admin || can("employees")) areas.push("career")
  if (!admin || can("salary")) areas.push("salary")
  if (!admin || can("leaves")) areas.push("balance")
  if (!admin || can("attendance")) areas.push("attendance")
  const all = admin && user.isSuperAdmin
  data.history = await Event.find(all ? {} : { ...scope, area: { $in: areas } })
    .populate("actor", "name")
    .populate("employee", "name employeeId")
    .sort("-createdAt")
  if (can("salary")) data.drafts = await SalaryDraft.find().sort("-month")
  return data
}

export const contactService = (body, user) =>
  Contact.findOneAndUpdate({ employee: user.id }, pick(body, "name relationship phone"), {
    upsert: true,
    runValidators: true,
    returnDocument: "after",
  })

export async function uploadService({ category, expiry }, user, id, file) {
  check(
    file && ["image/jpeg", "image/png"].includes(file.mimetype),
    "Choose a JPEG or PNG up to 2 MB",
  )
  check(!expiry || (validDate(expiry) && expiry >= today()), "Invalid expiry date")
  const jpeg = file.buffer[0] === 255 && file.buffer[1] === 216 && file.buffer[2] === 255
  const png = file.buffer.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
  check(file.mimetype === "image/jpeg" ? jpeg : png, "Image format mismatch")
  const image = await sharp(file.buffer, { limitInputPixels: 16000000 })
    .rotate()
    .resize(2400, 2400, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 90 })
    .toBuffer()
    .catch(() => null)
  check(image, "Use a valid image up to 16 megapixels")
  await FileRecord.findOneAndUpdate(
    { employee: user.id, category },
    {
      $set: { category, image, status: "Pending", feedback: "", ...(expiry ? { expiry } : {}) },
      ...(expiry ? {} : { $unset: { expiry: 1 } }),
    },
    { upsert: true, runValidators: true },
  )
  return { category }
}

export async function fileService(body, user, id) {
  check(!isAdminPortal(user) || hasPermission(user, "employees"), "Permission denied", 403)
  const query = isAdminPortal(user) ? { _id: id } : { _id: id, employee: user.id }
  const file = found(await FileRecord.findOne(query).select("+image"))
  return { image: file.image.toString("base64"), version: file.updatedAt }
}

export const verifyFileService = ({ status, feedback, version }, user, id) =>
  transaction(async () => {
    check(["Verified", "Rejected"].includes(status) && version, "Check review details")
    check(status !== "Rejected" || String(feedback || "").trim(), "Give a rejection reason")
    const file = await FileRecord.findOneAndUpdate(
      {
        _id: id,
        employee: { $ne: user.id },
        status: "Pending",
        updatedAt: version,
      },
      { status, feedback: String(feedback || "").slice(0, 500) },
      { returnDocument: "after" },
    )
    check(file, "Document changed or unavailable. Reopen the preview.", 409)
    await audit(user, file.employee, "documents", status + " document", file.category)
    await Notification.create({
      employee: file.employee,
      message: file.category + " document · " + status,
    })
    return file
  })

const stamp = (date, time) => new Date(date + "T" + time + ":00+05:30")
const minutes = (value) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3))
const version = (entry) => entry?.updatedAt.toISOString() || "missing"
export async function requestService(body, user) {
  const { reason, date, startTime, endTime, leave } = body
  const employee = user.id
  if (leave) {
    const record = found(await Leave.findOne({ _id: leave, employee, status: "Approved" }))
    check(record.start > today(), "Only future leave can be cancelled")
    return Review.create({
      employee,
      reason,
      leave,
      date: record.start,
      kind: "Leave cancellation",
      pendingKey: "leave-" + record.id,
    })
  }
  check(validDate(date) && date >= user.joiningDate && date <= today(), "Check attendance date")
  check(
    [startTime, endTime].every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) &&
      startTime < endTime &&
      stamp(date, endTime) <= new Date(),
    "Enter valid completed shift times in IST",
  )
  const entry = await Attendance.findOne({ employee, date })
  check(!entry?.leave && entry?.status !== "On Leave", "Approved leave takes precedence", 409)
  return Review.create({
    employee,
    date,
    startTime,
    endTime,
    reason,
    original: version(entry),
    pendingKey: employee + "-" + date,
  })
}

export const reviewService = ({ status, feedback }, user, id) =>
  transaction(async () => {
    const request = found(await Review.findById(id))
    const { employee, date, startTime, endTime, reason, kind } = request
    const correction = kind === "Attendance"
    check(
      hasPermission(user, correction ? "attendance" : "leaves") && String(employee) !== user.id,
      "Permission denied",
      403,
    )
    check(request.status === "Pending", "Already reviewed", 409)
    check(["Approved", "Rejected"].includes(status), "Invalid decision")
    check(status !== "Rejected" || String(feedback || "").trim(), "Give a rejection reason")
    if (status === "Approved" && correction) {
      const entry = await Attendance.findOne({ employee, date })
      check(
        !entry?.leave && entry?.status !== "On Leave" && version(entry) === request.original,
        "Attendance changed. Reject and request a fresh submission.",
        409,
      )
      const settings = await schedule(employee, entry)
      const half =
        (minutes(endTime) - minutes(startTime)) * 2 <
        minutes(settings.endTime) - minutes(settings.startTime)
      await Attendance.findOneAndUpdate(
        { employee, date },
        {
          checkIn: stamp(date, startTime),
          checkOut: stamp(date, endTime),
          reason,
          status: half ? "Half Day" : startTime > settings.startTime ? "Late" : "Present",
        },
        { upsert: true, runValidators: true },
      )
    } else if (status === "Approved") {
      const leave = await Leave.findOneAndUpdate(
        { _id: request.leave, employee, status: "Approved", start: { $gt: today() } },
        { status: "Cancelled", feedback: "Cancellation approved" },
      )
      check(leave, "Leave has started or changed", 409)
      const removed = await Attendance.deleteMany({ employee, leave: leave.id, status: "On Leave" })
      check(removed.deletedCount === leave.days, "Attendance has changed", 409)
      const key = leave.type.split(" ")[0].toLowerCase()
      if (key !== "unpaid") {
        const updated = await LeaveBalance.findOneAndUpdate(
          { employee, [key]: { $lte: 365 - leave.days } },
          { $inc: { [key]: leave.days } },
        )
        check(updated, "Review leave balance before restoring days", 409)
        await audit(user, employee, "balance", "Leave restored", key + " +" + leave.days)
      }
    }
    request.set({
      status,
      feedback: String(feedback || "").slice(0, 500),
      reviewer: user.name,
      pendingKey: undefined,
    })
    await request.save()
    await audit(
      user,
      employee,
      correction ? "attendance" : "leaves",
      kind + " · " + status,
      correction ? date + " " + startTime + "–" + endTime : date,
    )
    await Notification.create({ employee, message: kind + " · " + date + " · " + status })
    return request
  })
