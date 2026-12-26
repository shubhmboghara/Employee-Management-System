import { Attendance, Notification, Regularization, User } from "../models/index.js"
import { transaction } from "../config/db.js"
import { check, found } from "../utils/check.js"
import { today, validDate } from "../utils/date.js"
import { employeeRecordById } from "./employee.service.js"
import { recordAudit } from "./audit.service.js"
import { sendBulkEmail, sendEmail } from "./mail.service.js"
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/
const clip = (s) => String(s || "").slice(0, 500)
const REQUEST_TYPES = ["Missing Check-In", "Missing Check-Out", "Missing Both", "Status Correction"]
export const listRegularizationsService = (body, user) =>
  Regularization.find(user.role === "Admin" ? {} : { employee: user.id })
    .populate("employee", "name employeeId department image")
    .populate("decidedBy", "name")
    .sort({ createdAt: -1 })
    .lean()
export const createRegularizationService = async (body, user) => {
  check(user.role === "Employee" || user.employeeId, "Employee access required", 403)
  const date = String(body.date || "").trim()
  const requestType = String(body.requestType || "").trim()
  const requestedStatus = String(body.requestedStatus || "Present").trim()
  const reason = String(body.reason || "").trim()
  const requestedCheckIn = String(body.requestedCheckIn || "").trim()
  const requestedCheckOut = String(body.requestedCheckOut || "").trim()
  check(REQUEST_TYPES.includes(requestType), "Select a valid request type")
  check(["Present", "Late", "Half Day"].includes(requestedStatus), "Select a valid status")
  check(
    validDate(date) && (!user.joiningDate || date >= user.joiningDate) && date <= today(),
    "Choose a valid date between your joining date and today",
  )
  check(reason.length >= 3, "Provide a reason for regularization")
  const existingAtt = await Attendance.findOne({ employee: user.id, date }).lean()
  check(
    !existingAtt?.leave && existingAtt?.status !== "On Leave",
    "Approved leave takes precedence for this date",
    409,
  )
  const needIn = ["Missing Check-In", "Missing Both", "Status Correction"].includes(requestType)
  const needOut = ["Missing Check-Out", "Missing Both", "Status Correction"].includes(requestType)
  if (needIn) check(HHMM.test(requestedCheckIn), "Provide a valid requested check-in time (HH:mm)")
  if (needOut) check(HHMM.test(requestedCheckOut), "Provide a valid requested check-out time (HH:mm)")
  if (requestedCheckIn && requestedCheckOut)
    check(requestedCheckIn < requestedCheckOut, "Check-out time must follow check-in time")
  if (requestType === "Missing Check-Out" && !requestedCheckIn && !existingAtt?.checkIn)
    check(false, "No existing check-in found; choose Missing Both instead")
  if (requestType === "Missing Check-In" && !requestedCheckOut && !existingAtt?.checkOut)
    check(false, "No existing check-out found; choose Missing Both instead")
  let adminEmails = []
  const created = await transaction(async () => {
    check(
      !(await Regularization.exists({ employee: user.id, date, status: "Pending" })),
      "A pending regularization request already exists for this date",
      409,
    )
    const doc = await Regularization.create({
      employee: user.id,
      date,
      requestType,
      requestedStatus,
      requestedCheckIn: requestedCheckIn || undefined,
      requestedCheckOut: requestedCheckOut || undefined,
      reason,
      status: "Pending",
    })
    const admins = await User.find({
      role: "Admin",
      active: true,
      $or: [{ isSuperAdmin: true }, { permissions: "attendance" }],
    })
      .select("_id email")
      .lean()
    adminEmails = admins.map((a) => a.email)
    if (admins.length)
      await Notification.insertMany(
        admins.map((a) => ({
          employee: a._id,
          category: "attendance",
          message: clip("Attendance request • " + user.name + " (" + date + ")"),
        })),
      )
    return doc
  })
  if (adminEmails.length)
    await sendBulkEmail(adminEmails, {
      subject: "EMS • Attendance regularization from " + user.name,
      text:
        user.name +
        " requested attendance regularization for " +
        date +
        ".\nType: " +
        requestType +
        "\nStatus: " +
        requestedStatus +
        (requestedCheckIn ? "\nCheck-in: " + requestedCheckIn + " IST" : "") +
        (requestedCheckOut ? "\nCheck-out: " + requestedCheckOut + " IST" : "") +
        "\nReason: " +
        reason,
    })
  return created
}
export const decideRegularizationService = async (body, admin, id) => {
  const status = String(body.status || "").trim()
  const feedback = String(body.feedback || "").trim()
  check(["Approved", "Rejected"].includes(status), "Invalid decision status")
  if (status === "Rejected") check(feedback.length >= 2, "Enter a rejection reason")
  let empEmail = "",
    empName = ""
  const updated = await transaction(async () => {
    const reqDoc = found(await Regularization.findById(id))
    check(reqDoc.status === "Pending", "Request has already been decided", 409)
    check(String(reqDoc.employee) !== String(admin.id), "Cannot decide your own request", 403)
    const emp = await employeeRecordById(reqDoc.employee, false)
    empEmail = emp.email
    empName = emp.name
    let beforeStatus = null,
      beforeIn = null,
      beforeOut = null
    if (status === "Approved") {
      const existing = await Attendance.findOne({ employee: reqDoc.employee, date: reqDoc.date })
      check(
        !existing?.leave && existing?.status !== "On Leave",
        "Approved leave takes precedence for this date",
        409,
      )
      beforeStatus = existing?.status || "Absent"
      beforeIn = existing?.checkIn || null
      beforeOut = existing?.checkOut || null
      const toIstDate = (hhmm) => new Date(reqDoc.date + "T" + hhmm + ":00+05:30")
      const nextIn = reqDoc.requestedCheckIn ? toIstDate(reqDoc.requestedCheckIn) : existing?.checkIn
      const nextOut = reqDoc.requestedCheckOut ? toIstDate(reqDoc.requestedCheckOut) : existing?.checkOut
      check(nextIn && nextOut, "Both check-in and check-out times are required to synchronize")
      check(nextOut > nextIn, "Check-out time must follow check-in time")
      await Attendance.findOneAndUpdate(
        { employee: reqDoc.employee, date: reqDoc.date, leave: null },
        {
          employee: reqDoc.employee,
          date: reqDoc.date,
          status: reqDoc.requestedStatus,
          checkIn: nextIn,
          checkOut: nextOut,
          reason: clip("Regularized: " + reqDoc.reason),
        },
        { upsert: true, runValidators: true, returnDocument: "after" },
      )
    }
    const decided = await Regularization.findOneAndUpdate(
      { _id: id, status: "Pending" },
      { status, feedback: feedback || undefined, decidedBy: admin.id, decidedAt: new Date() },
      { returnDocument: "after", runValidators: true },
    )
    check(decided, "Request has already been decided", 409)
    await Notification.create({
      employee: reqDoc.employee,
      category: "attendance",
      message: clip(
        "Attendance request " +
          status.toLowerCase() +
          " (" +
          reqDoc.date +
          ")" +
          (feedback ? " — " + feedback : ""),
      ),
    })
    await recordAudit({
      actor: admin,
      action: status === "Approved" ? "regularization.approve" : "regularization.reject",
      module: "attendance",
      targetType: "Regularization",
      targetId: reqDoc.id,
      targetLabel: emp.name + " · " + reqDoc.date,
      summary:
        (status === "Approved" ? "Approved" : "Rejected") +
        " attendance regularization for " +
        emp.name +
        " (" +
        reqDoc.date +
        ")",
      changes:
        status === "Approved"
          ? [
              { field: "status", from: beforeStatus, to: reqDoc.requestedStatus },
              { field: "checkIn", from: beforeIn, to: reqDoc.requestedCheckIn || null },
              { field: "checkOut", from: beforeOut, to: reqDoc.requestedCheckOut || null },
            ]
          : [{ field: "requestStatus", from: "Pending", to: "Rejected" }],
    })
    return decided
  })
  if (empEmail)
    await sendEmail({
      to: empEmail,
      subject: "EMS • Attendance request " + status + " (" + updated.date + ")",
      text:
        "Hi " +
        empName +
        ",\n\nYour attendance regularization request for " +
        updated.date +
        " (" +
        updated.requestType +
        ") was " +
        status +
        "." +
        (feedback ? "\nNote: " + feedback : ""),
    })
  return updated
}
