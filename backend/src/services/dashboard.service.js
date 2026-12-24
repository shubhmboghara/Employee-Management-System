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
  User,
} from "../models/index.js"
import { adminPermissions } from "../models/fields.js"
import { hasPermission } from "../middleware/auth.middleware.js"
import { office, getAllEmployeesService, getAdminsService } from "./employee.service.js"
import { today } from "../utils/date.js"
import { listRecords } from "./attendance.service.js"
export const collections = {
  tasks: Task,
  salary: Salary,
  leaves: Leave,
  balances: LeaveBalance,
  attendance: Attendance,
}
const employeeSummary = () =>
  User.find({ role: "Employee" })
    .select("name employeeId department designation active image joiningDate")
    .populate("department designation")
    .sort({ createdAt: -1 })
    .lean()
export const getDashboardService = async (body, user) => {
  const admin = user.role === "Admin"
  const can = (permission) => hasPermission(user, permission)
  const data = {
    user: await user.populate("department designation"),
    today: today(),
    settings: await office(),
    announcements: await Announcement.find().sort({ createdAt: -1 }),
    holidays: await Holiday.find().sort("date"),
    notifications: await Notification.find({ employee: user.id }).sort({ createdAt: -1 }),
  }
  if (admin) {
    data.permissionOptions = adminPermissions
    const fullEmployees = can("employees")
    const needEmployees = [
      "employees",
      "attendance",
      "leaves",
      "salary",
      "tasks",
      "reports",
    ].some(can)
    const needDirectory = ["directory", "employees", "attendance", "reports"].some(can)
    data.employees = fullEmployees
      ? await getAllEmployeesService()
      : needEmployees
        ? await employeeSummary()
        : []
    data.departments = needDirectory ? await Department.find().sort("name") : []
    data.designations = needDirectory ? await Designation.find().sort("name") : []
  }
  if (admin && user.isSuperAdmin) data.admins = await getAdminsService()
  for (const [key, Model] of Object.entries(collections)) {
    const perm = key === "balances" ? "leaves" : key
    const allowed = !admin || can(perm) || (key !== "balances" && can("reports"))
    data[key] = allowed ? await listRecords(Model, user) : []
  }
  return data
}
