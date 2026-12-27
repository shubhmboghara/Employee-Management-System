import { schedule } from "./workplace.service.js"
import { audit } from "./audit.service.js"
import { Attendance, Holiday, Leave, LeaveBalance, Notification, User } from "../models/index.js"
import { transaction } from "../config/db.js"
import { check, found, pick } from "../utils/check.js"
import { clock, today, validDate, shift, hours } from "../utils/date.js"
import { office, employeeById, employeeRecordById } from "./employee.service.js"
import {
  hasPermission,
  isAdminPortal,
  canAccessEmployeePortal,
} from "../middleware/auth.middleware.js"
import { sendEmail, sendBulkEmail } from "./mail.service.js"
const clip = (s) => String(s || "").slice(0, 500)
export const own = (user) => (isAdminPortal(user) ? {} : { employee: user.id })
export const listRecords = (Model, user) =>
  Model.find(own(user))
    .populate("employee", "name employeeId department image")
    .sort(
      Model.modelName === "Salary"
        ? { month: -1, createdAt: -1 }
        : Model.modelName === "Attendance"
          ? { date: -1, createdAt: -1 }
          : { createdAt: -1 },
    )
    .lean()
const onDuty = (user) =>
  check(
    canAccessEmployeePortal(user) && Boolean(user.joiningDate) && user.joiningDate <= today(),
    "Employee access required",
    403,
  )
export const checkInService = (body, user) =>
  transaction(async () => {
    onDuty(user)
    const checkIn = new Date(),
      date = today(checkIn),
      settings = await schedule(user.id)
    check(
      !settings.weeklyOff.split(",").includes(String(new Date(date).getUTCDay())) &&
        !(await Holiday.exists({ date })),
      "Office closed",
    )
    const openShift = await Attendance.exists({
      employee: user.id,
      date: { $ne: date },
      checkIn: { $gt: new Date(checkIn.getTime() - 86400000) },
      checkOut: null,
    })
    check(!openShift, "Check out of the previous shift first", 409)
    const existing = await Attendance.findOne({ employee: user.id, date })
    check(
      !existing?.leave && existing?.status !== "On Leave",
      "You are on approved leave today",
      409,
    )
    check(
      !existing,
      existing?.checkIn
        ? "Already checked in today"
        : "Attendance already recorded for today (" + existing?.status + ")",
      409,
    )
    return Attendance.create({
      employee: user.id,
      date,
      checkIn,
      scheduledStart: settings.startTime,
      scheduledEnd: settings.endTime,
      status: clock(checkIn) > settings.startTime ? "Late" : "Present",
    })
  })
export const checkOutService = async (body, user) => {
  check(canAccessEmployeePortal(user), "Employee access required", 403)
  const entry = await Attendance.findOne({
    employee: user.id,
    checkIn: { $gt: new Date(Date.now() - 86400000) },
    checkOut: null,
  }).sort({ checkIn: -1 })
  check(entry, "No open check-in", 409)
  const checkOut = new Date(),
    settings = await schedule(user.id, entry)
  check(checkOut > entry.checkIn, "Invalid time")
  const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
  const worked = hours(entry.checkIn, checkOut)
  const shiftMinutes = minutes(settings.endTime) - minutes(settings.startTime)
  // Never label a 0-hour / accidental same-minute checkout (< 3 min) as Half Day
  const half = worked >= 0.05 && worked * 120 < shiftMinutes
  const updated = await Attendance.findOneAndUpdate(
    { _id: entry.id, checkOut: null },
    { checkOut, status: half ? "Half Day" : entry.status },
    { returnDocument: "after" },
  )
  check(updated, "Already checked out", 409)
  return updated
}
export const correctService = async (
  { employee, date, status, reason, startTime, endTime },
  actor,
) => {
  const user = await employeeRecordById(employee, false)
  check(
    validDate(date) && date >= user.joiningDate && date <= today() && status !== "On Leave",
    "Invalid correction",
  )
  check(typeof reason === "string" && reason.trim(), "Reason required")
  const working = ["Present", "Late", "Half Day"].includes(status)
  if (working)
    check(
      [startTime, endTime].every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) && startTime < endTime,
      "Provide valid in and out times",
    )
  const existing = await Attendance.findOne({ employee, date })
  check(!existing?.leave && existing?.status !== "On Leave", "Approved leave takes precedence", 409)
  const stamp = (time) => (working ? new Date(date + "T" + time + ":00+05:30") : null)
  check(employee !== actor.id, "Cannot correct your own attendance", 403)
  const saved = await transaction(async () => {
    const corrected = await Attendance.findOneAndUpdate(
      { employee, date, leave: null },
      { employee, date, status, reason, checkIn: stamp(startTime), checkOut: stamp(endTime) },
      { returnDocument: "after", upsert: true, runValidators: true },
    )
    await audit(
      actor,
      employee,
      "attendance",
      "Attendance corrected",
      date + " · " + status + (working ? " " + startTime + "–" + endTime : ""),
    )
    return corrected
  })
  await sendEmail({
    to: user.email,
    subject: "EMS • Attendance updated for " + date,
    text:
      "Hi " +
      user.name +
      ",\n\nYour attendance for " +
      date +
      " was updated by an administrator.\nStatus: " +
      status +
      (working ? "\nCheck-in: " + startTime + " IST\nCheck-out: " + endTime + " IST" : "") +
      "\nReason: " +
      reason.trim(),
  })
  return saved
}
const leaveDates = async (start, end, policy, status = 400) => {
  const days = (Date.parse(end) - Date.parse(start)) / 86400000 + 1
  check(days <= 366, "Maximum 366 days per request")
  const dates = Array.from({ length: days }, (_, i) => shift(start, i))
  const settings = await office()
  const holidays = await Holiday.find({ date: { $gte: start, $lte: end } })
    .select("date")
    .lean()
  const holidaySet = new Set(holidays.map((h) => h.date))
  if (days === 1 && holidaySet.has(start))
    check(false, "Selected date is a company holiday", status)
  const offDays = new Set((settings.weeklyOff || "").split(",").filter(Boolean))
  const working = dates.filter(
    (d) => !holidaySet.has(d) && !offDays.has(String(new Date(d + "T00:00:00Z").getUTCDay())),
  )
  check(working.length, "Selected dates fall on holidays or weekly offs", status)
  const leavePolicy = policy ?? settings.leavePolicy
  return { leavePolicy, dates: leavePolicy === "Working days" ? working : dates }
}
export const applyService = async ({ type, start, end, reason, expectedDays }, user) => {
  let adminEmails = []
  const leave = await transaction(async () => {
    onDuty(user)
    check(
      validDate(start) && validDate(end) && start >= today() && end >= start,
      "Check leave dates",
    )
    const { leavePolicy, dates } = await leaveDates(start, end)
    const days = dates.length
    check(
      expectedDays === undefined || Number(expectedDays) === days,
      "Office calendar changed. Refresh and review the leave dates.",
      409,
    )
    found(await LeaveBalance.findOneAndUpdate({ employee: user.id }, { $inc: { revision: 1 } }))
    check(
      !(await Leave.exists({
        employee: user.id,
        start: { $lte: end },
        end: { $gte: start },
        status: { $in: ["Pending", "Approved"] },
      })),
      "Overlapping request",
      409,
    )
    const created = await Leave.create({
      employee: user.id,
      type,
      start,
      end,
      reason,
      days,
      leavePolicy,
    })
    const admins = await User.find({
      role: "Admin",
      active: true,
      $or: [{ isSuperAdmin: true }, { permissions: "leaves" }],
    }).select("_id email")
    adminEmails = admins.map((a) => a.email)
    if (admins.length)
      await Notification.insertMany(
        admins.map((a) => ({
          employee: a.id,
          category: "leave",
          message: clip("Leave request • " + user.name + " (" + type + " from " + start + ")"),
        })),
      )
    return created
  })
  if (adminEmails.length)
    await sendBulkEmail(adminEmails, {
      subject: "EMS • Leave request from " + user.name,
      text:
        user.name +
        " (" +
        (user.employeeId || "") +
        ") requested " +
        type +
        " from " +
        start +
        " to " +
        end +
        " (" +
        leave.days +
        " day(s)).\nReason: " +
        reason,
    })
  return leave
}
export const decideService = async ({ status, feedback }, user, id) => {
  const admin = isAdminPortal(user)
  const cleanFeedback = typeof feedback === "string" ? feedback.trim() : ""
  let targetEmail = "",
    targetName = "",
    adminEmails = []
  const leave = await transaction(async () => {
    check(
      admin
        ? hasPermission(user, "leaves") && ["Approved", "Rejected"].includes(status)
        : status === "Cancelled",
      admin && !hasPermission(user, "leaves") ? "Permission denied" : "Not permitted",
      403,
    )
    if (status === "Rejected") check(cleanFeedback, "Enter a rejection reason")
    if (admin) {
      const target = await Leave.findOne({ _id: id, status: "Pending" }).select("employee")
      if (target)
        check(
          String(target.employee) !== String(user.id),
          "Cannot decide your own leave request",
          403,
        )
    }
    const updated = await Leave.findOneAndUpdate(
      { _id: id, status: "Pending", ...own(user) },
      { status, decidedAt: new Date(), decidedBy: user.name, feedback: admin ? cleanFeedback : "" },
      { returnDocument: "after", runValidators: true },
    )
    check(updated, "Pending leave unavailable", 409)
    const { employee, type, start, end, days } = updated
    await audit(user, employee, "leaves", "Leave " + status, start + " – " + end)
    if (status === "Approved") {
      const { dates } = await leaveDates(start, end, updated.leavePolicy, 409)
      check(
        dates.length === days,
        "Calendar changed. Ask the employee to resubmit this request.",
        409,
      )
      const emp = await employeeRecordById(employee)
      targetEmail = emp.email
      targetName = emp.name
      const key = type.split(" ")[0].toLowerCase()
      if (key !== "unpaid") {
        const balance = await LeaveBalance.findOneAndUpdate(
          { employee, [key]: { $gte: days } },
          { $inc: { [key]: -days } },
        )
        check(balance, "Insufficient balance", 409)
        await audit(user, employee, "balance", "Leave used", key + " −" + days)
      }
      await Attendance.insertMany(
        dates.map((date) => ({
          employee,
          date,
          leave: id,
          status: "On Leave",
        })),
        { ordered: true },
      )
    } else if (admin) {
      const emp = await User.findById(employee).select("name email")
      targetEmail = emp?.email || ""
      targetName = emp?.name || ""
    }
    if (admin)
      await Notification.create({
        employee,
        category: "leave",
        message: clip(
          type + " from " + start + " • " + status + (cleanFeedback ? " — " + cleanFeedback : ""),
        ),
      })
    else {
      const admins = await User.find({
        role: "Admin",
        active: true,
        $or: [{ isSuperAdmin: true }, { permissions: "leaves" }],
      }).select("_id email")
      adminEmails = admins.map((a) => a.email)
      if (admins.length)
        await Notification.insertMany(
          admins.map((a) => ({
            employee: a.id,
            category: "leave",
            message: clip("Leave cancelled • " + user.name + " (" + type + " from " + start + ")"),
          })),
        )
    }
    return updated
  })
  if (admin && targetEmail)
    await sendEmail({
      to: targetEmail,
      subject: "EMS • Leave " + status + " (" + leave.start + ")",
      text:
        "Hi " +
        targetName +
        ",\n\nYour " +
        leave.type +
        " request from " +
        leave.start +
        " to " +
        leave.end +
        " (" +
        leave.days +
        " day(s)) was " +
        status +
        "." +
        (cleanFeedback ? "\nFeedback: " + cleanFeedback : ""),
    })
  else if (!admin && adminEmails.length)
    await sendBulkEmail(adminEmails, {
      subject: "EMS • Leave cancelled by " + user.name,
      text:
        user.name +
        " cancelled their pending " +
        leave.type +
        " request from " +
        leave.start +
        " to " +
        leave.end +
        ".",
    })
  return leave
}
export const balanceService = async (body, user, id) => {
  for (const key of ["casual", "sick", "paid"])
    check(body[key] === undefined || typeof body[key] !== "boolean", "Invalid " + key + " balance")
  const emp = await employeeById(id, false)
  const { previous, updated } = await transaction(async () => {
    const previous = found(await LeaveBalance.findOne({ employee: id }).lean())
    const updated = found(
      await LeaveBalance.findOneAndUpdate({ employee: id }, pick(body, "casual sick paid"), {
        returnDocument: "after",
        runValidators: true,
      }),
    )
    const changes = ["casual", "sick", "paid"]
      .filter((key) => previous[key] !== updated[key])
      .map((key) => key + " " + previous[key] + " → " + updated[key])
    if (changes.length) await audit(user, id, "balance", "Balance adjusted", changes.join(", "))
    return { previous, updated }
  })
  const changed =
    previous.casual !== updated.casual ||
    previous.sick !== updated.sick ||
    previous.paid !== updated.paid
  if (changed && emp.email)
    await sendEmail({
      to: emp.email,
      subject: "EMS • Leave balance updated",
      text:
        "Hi " +
        emp.name +
        ",\n\nYour leave balance was updated by an administrator.\nCasual: " +
        updated.casual +
        " day(s)\nSick: " +
        updated.sick +
        " day(s)\nPaid: " +
        updated.paid +
        " day(s)",
    })
  return updated
}
