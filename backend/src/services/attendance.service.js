import { Attendance, Holiday, Leave, LeaveBalance, Notification, User } from "../models/index.js"
import { transaction } from "../config/db.js"
import { check, found, pick } from "../utils/check.js"
import { clock, today, validDate, shift, hours } from "../utils/date.js"
import { office, employeeById } from "./employee.service.js"
import { hasPermission } from "../middleware/auth.middleware.js"
export const own = (user) => (user.role === "Admin" ? {} : { employee: user.id })
export const listRecords = (Model, user) =>
  Model.find(own(user))
    .populate("employee", "name employeeId department image")
    .sort(Model.modelName === "Salary" ? { month: -1, createdAt: -1 } : { createdAt: -1 })
    .lean()
const onDuty = (user) =>
  check(user.role === "Employee" && user.joiningDate <= today(), "Employee access required", 403)
export const checkInService = (body, user) =>
  transaction(async () => {
    onDuty(user)
    const date = today(),
      settings = await office(),
      checkIn = new Date()
    check(
      !settings.weeklyOff.split(",").includes(String(new Date(date).getUTCDay())) &&
        !(await Holiday.exists({ date })),
      "Office closed",
    )
    const existing = await Attendance.findOne({ employee: user.id, date })
    check(!existing?.leave && existing?.status !== "On Leave", "You are on approved leave today", 409)
    check(!existing, "Already checked in today", 409)
    return Attendance.create({
      employee: user.id,
      date,
      checkIn,
      status: clock(checkIn) > settings.startTime ? "Late" : "Present",
    })
  })
export const checkOutService = async (body, user) => {
  onDuty(user)
  const entry = await Attendance.findOne({
    employee: user.id,
    checkIn: { $gte: new Date(Date.now() - 86400000) },
    checkOut: null,
  }).sort({ checkIn: -1 })
  check(entry, "No open check-in", 409)
  const checkOut = new Date(),
    settings = await office()
  check(checkOut > entry.checkIn, "Invalid time")
  const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
  const worked = hours(entry.checkIn, checkOut)
  const shiftMinutes = minutes(settings.endTime) - minutes(settings.startTime)
  // Never label a 0-hour / accidental same-minute checkout (< 3 min) as Half Day
  const half = worked >= 0.05 && worked * 120 < shiftMinutes
  return found(
    await Attendance.findOneAndUpdate(
      { _id: entry.id, checkOut: null },
      { checkOut, status: half ? "Half Day" : entry.status },
      { returnDocument: "after" },
    ),
  )
}
export const correctService = async ({ employee, date, status, reason, startTime, endTime }) => {
  const user = await employeeById(employee, false)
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
  return Attendance.findOneAndUpdate(
    { employee, date, leave: null },
    { employee, date, status, reason, checkIn: stamp(startTime), checkOut: stamp(endTime) },
    { returnDocument: "after", upsert: true, runValidators: true },
  )
}
export const applyService = ({ type, start, end, reason }, user) =>
  transaction(async () => {
    onDuty(user)
    check(
      validDate(start) && validDate(end) && start >= today() && end >= start,
      "Check leave dates",
    )
    const days = (Date.parse(end) - Date.parse(start)) / 86400000 + 1
    check(days <= 366, "Maximum 366 days per request")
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
    const leave = await Leave.create({ employee: user.id, type, start, end, reason, days })
    const admins = await User.find({
      role: "Admin",
      active: true,
      $or: [{ isSuperAdmin: true }, { permissions: "leaves" }],
    }).select("_id")
    if (admins.length)
      await Notification.insertMany(
        admins.map((a) => ({
          employee: a.id,
          category: "leave",
          message: "Leave request • " + user.name + " (" + type + " from " + start + ")",
        })),
      )
    return leave
  })
export const decideService = ({ status, feedback }, user, id) =>
  transaction(async () => {
    const admin = user.role === "Admin"
    check(
      admin
        ? hasPermission(user, "leaves") && ["Approved", "Rejected"].includes(status)
        : status === "Cancelled",
      admin && !hasPermission(user, "leaves") ? "Permission denied" : "Not permitted",
      403,
    )
    if (status === "Rejected")
      check(typeof feedback === "string" && feedback.trim(), "Enter a rejection reason")
    const leave = await Leave.findOneAndUpdate(
      { _id: id, status: "Pending", ...own(user) },
      { status, feedback: admin ? feedback : "" },
      { returnDocument: "after" },
    )
    check(leave, "Pending leave unavailable", 409)
    const { employee, type, start, days } = leave
    if (status === "Approved") {
      await employeeById(employee)
      const key = type.split(" ")[0].toLowerCase()
      if (key !== "unpaid") {
        const balance = await LeaveBalance.findOneAndUpdate(
          { employee, [key]: { $gte: days } },
          { $inc: { [key]: -days } },
        )
        check(balance, "Insufficient balance", 409)
      }
      await Attendance.insertMany(
        Array.from({ length: days }, (_, i) => ({
          employee,
          date: shift(start, i),
          leave: id,
          status: "On Leave",
        })),
        { ordered: true },
      )
    }
    if (admin)
      await Notification.create({
        employee,
        category: "leave",
        message: type + " from " + start + " • " + status + (feedback ? " — " + feedback : ""),
      })
    else {
      const admins = await User.find({
        role: "Admin",
        active: true,
        $or: [{ isSuperAdmin: true }, { permissions: "leaves" }],
      }).select("_id")
      if (admins.length)
        await Notification.insertMany(
          admins.map((a) => ({
            employee: a.id,
            category: "leave",
            message: "Leave cancelled • " + user.name + " (" + type + " from " + start + ")",
          })),
        )
    }
    return leave
  })
export const balanceService = async (body, user, id) =>
  found(
    await LeaveBalance.findOneAndUpdate({ employee: id }, pick(body, "casual sick paid"), {
      returnDocument: "after",
      runValidators: true,
    }),
  )
