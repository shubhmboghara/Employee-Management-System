import { Attendance, Department, Holiday, Leave, Salary, Task, User } from "../models/index.js"
import { office } from "./employee.service.js"
import { listRecords } from "./attendance.service.js"
import { today } from "../utils/date.js"
import { check, pick } from "../utils/check.js"
import { hasPermission } from "../middleware/auth.middleware.js"
import { sendBulkEmail } from "./mail.service.js"
import { recordAudit } from "./audit.service.js"
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
export const reportService = async (body, user) => {
  const showPay = hasPermission(user, "employees") || hasPermission(user, "salary")
  return {
    employees: await User.find({ role: "Employee" })
      .select(
        "name employeeId department designation active image joiningDate" +
          (showPay ? " basicSalary" : ""),
      )
      .populate("department designation")
      .sort({ createdAt: -1 })
      .lean(),
    departments: await Department.find().sort("name").lean(),
    attendance: await listRecords(Attendance, user),
    salary: await listRecords(Salary, user),
    tasks: await listRecords(Task, user),
    leaves: await listRecords(Leave, user),
    holidays: await Holiday.find().sort("date").lean(),
    settings: await office(),
    today: today(),
  }
}
export const settingsService = async (body, actor) => {
  const settings = await office()
  const prevStart = settings.startTime
  const prevEnd = settings.endTime
  const prevOff = settings.weeklyOff
  const prevPolicy = settings.leavePolicy
  settings.set(pick(body, "startTime endTime weeklyOff leavePolicy"))
  check(
    /^([01]\d|2[0-3]):[0-5]\d$/.test(settings.startTime) &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(settings.endTime),
    "Use HH:mm format for start and end times",
  )
  check(settings.startTime < settings.endTime, "End time must follow start time")
  const days = settings.weeklyOff.split(",").filter(Boolean)
  check(
    days.length >= 1 &&
      days.every((d) => /^[0-6]$/.test(d)) &&
      new Set(days).size === days.length &&
      days.length < 7,
    "Choose 1–6 unique weekly off days (0–6)",
  )
  const saved = await settings.save()
  const changed =
    saved.startTime !== prevStart || saved.endTime !== prevEnd || saved.weeklyOff !== prevOff ||
    saved.leavePolicy !== prevPolicy
  if (changed) {
    await recordAudit({
      actor,
      action: "settings.update",
      module: "settings",
      targetType: "Settings",
      targetId: "office",
      targetLabel: "Office settings",
      summary: "Updated office schedule / leave policy settings",
      changes: [
        { field: "startTime", from: prevStart, to: saved.startTime },
        { field: "endTime", from: prevEnd, to: saved.endTime },
        { field: "weeklyOff", from: prevOff, to: saved.weeklyOff },
        { field: "leavePolicy", from: prevPolicy, to: saved.leavePolicy },
      ],
    })
    const users = await User.find({
      active: true,
      $or: [{ role: "Employee" }, { employeeId: { $exists: true, $ne: null } }],
    })
      .select("email")
      .lean()
    const recipients = users.map((u) => u.email)
    if (recipients.length) {
      const offLabels = days
        .slice()
        .sort()
        .map((d) => DAY_NAMES[Number(d)])
        .join(", ")
      await sendBulkEmail(recipients, {
        subject: "EMS • Office schedule updated",
        text:
          "Office schedule has been updated by an administrator.\nHours: " +
          saved.startTime +
          "–" +
          saved.endTime +
          " IST\nWeekly off: " +
          offLabels + "\nLeave counting for new requests: " + saved.leavePolicy,
      })
    }
  }
  return saved
}
