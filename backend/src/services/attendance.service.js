import { Attendance, Holiday, Leave, LeaveBalance, Notification, User } from "../models/index.js"
import { transaction } from "../config/db.js"
import { check, found, pick } from "../utils/check.js"
import { clock, today, validDate, shift, hours } from "../utils/date.js"
import { office, employeeById, employeeRecordById } from "./employee.service.js"
import { hasPermission } from "../middleware/auth.middleware.js"
import { sendEmail, sendBulkEmail } from "./mail.service.js"
import { recordAudit } from "./audit.service.js"
import { recordBalanceHistory } from "./history.service.js"
const clip = (s) => String(s || "").slice(0, 500)
export const own = (user) => (user.role === "Admin" ? {} : { employee: user.id })
export const listRecords = (Model, user) => {
  const filter = own(user)
  if (Model.modelName === "Salary" && user.role !== "Admin") filter.status = { $ne: "Draft" }
  return Model.find(filter)
    .populate("employee", "name employeeId department image")
    .sort(
      Model.modelName === "Salary"
        ? { month: -1, createdAt: -1 }
        : Model.modelName === "Attendance"
          ? { date: -1, createdAt: -1 }
          : { createdAt: -1 },
    )
    .lean()
}
const onDuty = (user) =>
  check(user.role === "Employee" && user.joiningDate <= today(), "Employee access required", 403)
export const checkInService = (body, user) =>
  transaction(async () => {
    onDuty(user)
    const checkIn = new Date(),
      date = today(checkIn),
      settings = await office()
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
    check(!existing?.leave && existing?.status !== "On Leave", "You are on approved leave today", 409)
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
      status: clock(checkIn) > settings.startTime ? "Late" : "Present",
    })
  })
export const checkOutService = async (body, user) => {
  check(user.role === "Employee" || user.employeeId, "Employee access required", 403)
  const entry = await Attendance.findOne({
    employee: user.id,
    checkIn: { $gt: new Date(Date.now() - 86400000) },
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
  const updated = await Attendance.findOneAndUpdate(
    { _id: entry.id, checkOut: null },
    { checkOut, status: half ? "Half Day" : entry.status },
    { returnDocument: "after" },
  )
  check(updated, "Already checked out", 409)
  return updated
}
export const correctService = async ({ employee, date, status, reason, startTime, endTime }, admin) => {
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
  const prevStatus = existing?.status || "Absent"
  const stamp = (time) => (working ? new Date(date + "T" + time + ":00+05:30") : null)
  const saved = await Attendance.findOneAndUpdate(
    { employee, date, leave: null },
    { employee, date, status, reason, checkIn: stamp(startTime), checkOut: stamp(endTime) },
    { returnDocument: "after", upsert: true, runValidators: true },
  )
  await recordAudit({
    actor: admin,
    action: "attendance.correct",
    module: "attendance",
    targetType: "Attendance",
    targetId: saved.id,
    targetLabel: user.name + " · " + date,
    summary: "Corrected attendance for " + user.name + " (" + date + ") to " + status,
    changes: [
      { field: "status", from: prevStatus, to: status },
      ...(working
        ? [
            { field: "checkIn", from: existing?.checkIn || null, to: startTime },
            { field: "checkOut", from: existing?.checkOut || null, to: endTime },
          ]
        : []),
      { field: "reason", from: null, to: reason.trim() },
    ],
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
  const holidays = await Holiday.find({ date: { $gte: start, $lte: end } }).select("date").lean()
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
    check(expectedDays === undefined || Number(expectedDays) === days,
      "Office calendar changed. Refresh and review the leave dates.", 409)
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
      timeline: [
        {
          action: "Submitted",
          actor: user.id,
          actorName: user.name,
          role: user.role,
          note: String(reason || "").trim(),
          at: new Date(),
        },
      ],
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
  const admin = user.role === "Admin"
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
      {
        status,
        feedback: admin ? cleanFeedback : "",
        $push: {
          timeline: {
            action: status,
            actor: user.id,
            actorName: user.name,
            role: user.isSuperAdmin ? "Super Admin" : user.role,
            note: admin ? cleanFeedback : "Cancelled by employee",
            at: new Date(),
          },
        },
      },
      { returnDocument: "after", runValidators: true },
    )
    check(updated, "Pending leave unavailable", 409)
    const { employee, type, start, end, days } = updated
    if (status === "Approved") {
      const { dates } = await leaveDates(start, end, updated.leavePolicy, 409)
      check(dates.length === days, "Calendar changed. Ask the employee to resubmit this request.", 409)
      const emp = await employeeRecordById(employee)
      targetEmail = emp.email
      targetName = emp.name
      const key = type.split(" ")[0].toLowerCase()
      if (key !== "unpaid") {
        const beforeBal = await LeaveBalance.findOne({ employee }).lean()
        const balance = await LeaveBalance.findOneAndUpdate(
          { employee, [key]: { $gte: days } },
          { $inc: { [key]: -days } },
          { returnDocument: "after" },
        )
        check(balance, "Insufficient balance", 409)
        await recordBalanceHistory({
          employee,
          actor: user,
          source: "approval",
          leave: id,
          reason: type + " approved (" + start + " to " + end + ")",
          before: beforeBal,
          after: balance,
        })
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
      await recordAudit({
        actor: user,
        action: "leave.approve",
        module: "leaves",
        targetType: "Leave",
        targetId: id,
        targetLabel: emp.name + " · " + start,
        summary: "Approved " + type + " (" + days + "d) for " + emp.name,
        changes: [{ field: "status", from: "Pending", to: "Approved" }],
      })
    } else if (admin) {
      const emp = await User.findById(employee).select("name email")
      targetEmail = emp?.email || ""
      targetName = emp?.name || ""
      await recordAudit({
        actor: user,
        action: "leave.reject",
        module: "leaves",
        targetType: "Leave",
        targetId: id,
        targetLabel: (emp?.name || "Employee") + " · " + start,
        summary: "Rejected " + type + " (" + days + "d) for " + (emp?.name || "Employee"),
        changes: [
          { field: "status", from: "Pending", to: "Rejected" },
          ...(cleanFeedback ? [{ field: "feedback", from: null, to: cleanFeedback }] : []),
        ],
      })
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
export const requestLeaveCancelService = async (body, user, id) => {
  check(user.role === "Employee" || user.employeeId, "Employee access required", 403)
  const reason = String(body.reason || "").trim()
  check(reason.length >= 3, "Provide a cancellation reason")
  let adminEmails = []
  const updated = await transaction(async () => {
    const leave = found(await Leave.findOne({ _id: id, employee: user.id }))
    check(leave.status === "Approved", "Only approved leaves can request cancellation", 409)
    check(leave.end >= today(), "Past leaves cannot be cancelled", 409)
    check(leave.cancelRequest?.status !== "Pending", "Cancellation request is already pending", 409)
    leave.cancelRequest = {
      status: "Pending",
      reason,
      requestedAt: new Date(),
    }
    leave.timeline.push({
      action: "Cancellation Requested",
      actor: user.id,
      actorName: user.name,
      role: user.role,
      note: reason,
      at: new Date(),
    })
    await leave.save()
    const admins = await User.find({
      role: "Admin",
      active: true,
      $or: [{ isSuperAdmin: true }, { permissions: "leaves" }],
    })
      .select("_id email")
      .lean()
    adminEmails = admins.map((a) => a.email)
    if (admins.length)
      await Notification.insertMany(
        admins.map((a) => ({
          employee: a._id,
          category: "leave",
          message: clip("Leave cancel request • " + user.name + " (" + leave.start + ")"),
        })),
      )
    return leave
  })
  if (adminEmails.length)
    await sendBulkEmail(adminEmails, {
      subject: "EMS • Approved leave cancellation requested by " + user.name,
      text:
        user.name +
        " requested cancellation of their approved " +
        updated.type +
        " from " +
        updated.start +
        " to " +
        updated.end +
        ".\nReason: " +
        reason,
    })
  return updated
}
export const decideLeaveCancelService = async (body, admin, id) => {
  const decision = String(body.status || "").trim()
  const feedback = String(body.feedback || "").trim()
  check(["Approved", "Rejected"].includes(decision), "Invalid cancellation decision")
  if (decision === "Rejected") check(feedback.length >= 2, "Provide a reason for rejecting cancellation")
  let empEmail = "",
    empName = ""
  const updated = await transaction(async () => {
    const leave = found(await Leave.findById(id))
    check(leave.status === "Approved", "Leave is not currently approved", 409)
    check(leave.cancelRequest?.status === "Pending", "No pending cancellation request", 409)
    check(String(leave.employee) !== String(admin.id), "Cannot decide your own leave request", 403)
    const emp = await User.findById(leave.employee).select("name email").lean()
    empEmail = emp?.email || ""
    empName = emp?.name || "Employee"
    leave.cancelRequest.status = decision
    leave.cancelRequest.decidedBy = admin.id
    leave.cancelRequest.decidedAt = new Date()
    leave.cancelRequest.feedback = feedback || undefined
    leave.timeline.push({
      action: decision === "Approved" ? "Cancellation Approved" : "Cancellation Rejected",
      actor: admin.id,
      actorName: admin.name,
      role: admin.isSuperAdmin ? "Super Admin" : admin.role,
      note: feedback || (decision === "Approved" ? "Balance restored" : "Leave remains active"),
      at: new Date(),
    })
    if (decision === "Approved") {
      leave.status = "Cancelled"
      await Attendance.deleteMany({ leave: leave._id })
      const key = leave.type.split(" ")[0].toLowerCase()
      if (key !== "unpaid") {
        const beforeBal = await LeaveBalance.findOne({ employee: leave.employee }).lean()
        if (beforeBal) {
          const nextVal = Math.min(365, (beforeBal[key] || 0) + leave.days)
          const afterBal = await LeaveBalance.findOneAndUpdate(
            { employee: leave.employee },
            { [key]: nextVal },
            { returnDocument: "after" },
          )
          await recordBalanceHistory({
            employee: leave.employee,
            actor: admin,
            source: "cancellation",
            leave: leave._id,
            reason: "Refunded from cancelled " + leave.type + " (" + leave.start + ")",
            before: beforeBal,
            after: afterBal,
          })
        }
      }
    }
    await leave.save()
    await Notification.create({
      employee: leave.employee,
      category: "leave",
      message: clip(
        "Leave cancellation " +
          decision.toLowerCase() +
          " (" +
          leave.start +
          ")" +
          (feedback ? " — " + feedback : ""),
      ),
    })
    await recordAudit({
      actor: admin,
      action: decision === "Approved" ? "leave.cancel_approve" : "leave.cancel_reject",
      module: "leaves",
      targetType: "Leave",
      targetId: leave.id,
      targetLabel: empName + " · " + leave.start,
      summary:
        decision +
        " cancellation request for " +
        empName +
        "'s " +
        leave.type +
        " (" +
        leave.start +
        ")",
      changes: [
        { field: "cancelRequest", from: "Pending", to: decision },
        ...(decision === "Approved" ? [{ field: "status", from: "Approved", to: "Cancelled" }] : []),
      ],
    })
    return leave
  })
  if (empEmail)
    await sendEmail({
      to: empEmail,
      subject: "EMS • Leave cancellation " + decision + " (" + updated.start + ")",
      text:
        "Hi " +
        empName +
        ",\n\nYour cancellation request for " +
        updated.type +
        " (" +
        updated.start +
        " to " +
        updated.end +
        ") was " +
        decision +
        "." +
        (decision === "Approved" ? "\nYour leave balance and attendance records have been updated." : "") +
        (feedback ? "\nNote: " + feedback : ""),
    })
  return updated
}
export const balanceService = async (body, user, id) => {
  for (const key of ["casual", "sick", "paid"])
    check(body[key] === undefined || typeof body[key] !== "boolean", "Invalid " + key + " balance")
  const emp = await employeeById(id, false)
  const previous = found(await LeaveBalance.findOne({ employee: id }).lean())
  const updated = found(
    await LeaveBalance.findOneAndUpdate({ employee: id }, pick(body, "casual sick paid"), {
      returnDocument: "after",
      runValidators: true,
    }),
  )
  const changed =
    previous.casual !== updated.casual ||
    previous.sick !== updated.sick ||
    previous.paid !== updated.paid
  if (changed) {
    const reason = String(body.reason || "Manual adjustment").trim()
    await recordBalanceHistory({
      employee: id,
      actor: user,
      source: "manual",
      reason,
      before: previous,
      after: updated,
    })
    await recordAudit({
      actor: user,
      action: "leave.balance_update",
      module: "leaves",
      targetType: "LeaveBalance",
      targetId: String(id),
      targetLabel: emp.name + " (" + emp.employeeId + ")",
      summary: "Adjusted leave balance for " + emp.name,
      changes: [
        { field: "casual", from: previous.casual, to: updated.casual },
        { field: "sick", from: previous.sick, to: updated.sick },
        { field: "paid", from: previous.paid, to: updated.paid },
      ],
    })
    if (emp.email)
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
  }
  return updated
}
