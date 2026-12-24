import { Attendance, Department, Holiday, Leave, Salary, Task, User } from "../models/index.js"
import { office } from "./employee.service.js"
import { listRecords } from "./attendance.service.js"
import { today } from "../utils/date.js"
import { check, pick } from "../utils/check.js"
export const reportService = async (body, user) => ({
  employees: await User.find({ role: "Employee" })
    .select("name employeeId department designation active image joiningDate basicSalary")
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
})
export const settingsService = async (body) => {
  const settings = await office()
  settings.set(pick(body, "startTime endTime weeklyOff"))
  check(settings.startTime < settings.endTime, "End time must follow start time")
  const days = settings.weeklyOff.split(",").filter(Boolean)
  check(
    days.every((d) => /^[0-6]$/.test(d)) &&
      new Set(days).size === days.length &&
      days.length < 7,
    "Choose 1–6 unique weekly off days (0–6)",
  )
  return settings.save()
}
