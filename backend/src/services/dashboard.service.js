import {
  Attendance,
  Task,
  Salary,
  Leave,
  LeaveBalance,
  Holiday,
  Announcement,
  Notification,
  Department,
  Designation,
} from "../models/index.js"
import { office, getAllEmployeesService } from "./employee.service.js"
import { today } from "../utils/date.js"
import { listRecords } from "./attendance.service.js"
export const collections = {
  tasks: Task,
  salary: Salary,
  leaves: Leave,
  balances: LeaveBalance,
  attendance: Attendance,
}
export const getDashboardService = async (body, user) => {
  const admin = user.role === "Admin"
  const data = {
    user: await user.populate("department designation"),
    today: today(),
    settings: await office(),
    announcements: await Announcement.find().sort({ createdAt: -1 }),
    holidays: await Holiday.find().sort("date"),
    notifications: await Notification.find({ employee: user.id }).sort({ createdAt: -1 }),
  }
  if (admin) {
    data.employees = await getAllEmployeesService()
    data.departments = await Department.find().sort("name")
    data.designations = await Designation.find().sort("name")
  }
  for (const [key, Model] of Object.entries(collections)) data[key] = await listRecords(Model, user)
  return data
}
