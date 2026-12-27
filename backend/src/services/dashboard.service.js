import { workplaceData } from "./workplace.service.js"
import { workflowData } from "./workflow.service.js"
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
import { hasPermission, isAdminPortal } from "../middleware/auth.middleware.js"
import { office, getAllEmployeesService, getAdminsService } from "./employee.service.js"
import { today, shift } from "../utils/date.js"
import { listRecords } from "./attendance.service.js"
export const collections = {
  tasks: Task,
  salary: Salary,
  leaves: Leave,
  balances: LeaveBalance,
  attendance: Attendance,
}
const employeeSummary = (includePay) =>
  User.find({ role: "Employee" })
    .select(
      "name employeeId department designation active image joiningDate" +
        (includePay ? " basicSalary" : ""),
    )
    .populate("department designation")
    .sort({ createdAt: -1 })
    .lean()
export const getDashboardService = async (body, user) => {
  const admin = isAdminPortal(user)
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
      "directory",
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
        ? await employeeSummary(can("salary"))
        : []
    data.departments = needDirectory ? await Department.find().sort("name") : []
    data.designations = needDirectory ? await Designation.find().sort("name") : []
  } else if (data.settings) {
    const s = data.settings.toObject?.() ?? { ...data.settings }
    delete s.sequence
    data.settings = s
  }
  if (admin && user.isSuperAdmin) data.admins = await getAdminsService()
  for (const [key, Model] of Object.entries(collections)) {
    const perm = key === "balances" ? "leaves" : key
    const allowed = !admin || can(perm) || (key !== "balances" && can("reports"))
    data[key] = allowed ? await listRecords(Model, user) : []
  }
  if (admin) {
    const liveAlerts = []
    for (const lv of data.leaves.filter((l) => l.status === "Pending"))
      liveAlerts.push({
        _id: "pending-leave-" + lv._id,
        category: "leave",
        read: false,
        synthetic: true,
        link: can("leaves") ? "/leaves" : can("reports") ? "/reports" : "/",
        createdAt: lv.updatedAt || lv.createdAt,
        message: "Pending leave • " + (lv.employee?.name || "Employee") + " (" + lv.days + "d)",
      })
    for (const tk of data.tasks.filter((t) => t.status !== "Completed" && t.deadline < data.today))
      liveAlerts.push({
        _id: "overdue-task-" + tk._id,
        category: "task",
        read: false,
        synthetic: true,
        link: can("tasks") ? "/tasks" : can("reports") ? "/reports" : "/",
        createdAt: tk.updatedAt || tk.createdAt,
        message: "Overdue task • " + tk.title + " (" + (tk.employee?.name || "Unassigned") + ")",
      })
    const weekAhead = new Date(Date.parse(data.today) + 7 * 86400000).toISOString().slice(0, 10)
    for (const h of data.holidays.filter((x) => x.date >= data.today && x.date <= weekAhead))
      liveAlerts.push({
        _id: "holiday-" + h._id,
        category: "holiday",
        read: false,
        synthetic: true,
        link: can("notices") ? "/holidays" : "/",
        createdAt: h.createdAt || h.date,
        message: "Upcoming holiday • " + h.title + " (" + h.date + ")",
      })
    const ts = (v) => (v ? new Date(v).getTime() || 0 : 0)
    data.notifications = [...liveAlerts, ...data.notifications].sort(
      (a, b) => ts(b.createdAt) - ts(a.createdAt),
    )
  }
  const workflow = await workflowData(user)
  const due = shift(data.today, 30)
  const reminders = (workflow.documents || [])
    .filter((file) => file.expiry && file.expiry <= due)
    .map((file) => ({
      _id: "expiry-" + file.id,
      synthetic: true,
      category: "document",
      link: admin ? "/employees" : "/profile",
      createdAt: file.updatedAt,
      message:
        (admin
          ? (workflow.staff.find((person) => person.id === String(file.employee))?.name ||
              "Employee") + " · "
          : "") +
        file.category +
        (file.expiry < data.today ? " expired " : " expires ") +
        file.expiry,
    }))
  if (admin) {
    for (const request of workflow.reviews.filter((row) => row.status === "Pending")) {
      reminders.push({
        _id: "review-" + request.id,
        synthetic: true,
        category: "review",
        link: request.kind === "Attendance" ? "/attendance" : "/leaves",
        createdAt: request.createdAt,
        message: request.kind + " request · " + request.employee?.name + " · " + request.date,
      })
    }
  }
  const workplace = await workplaceData(user)
  if (admin) {
    for (const request of workplace.requests || []) {
      if (request.status !== "Pending") continue
      reminders.push({
        _id: "staff-request-" + request._id,
        synthetic: true,
        category: "workplace",
        link: "/requests",
        createdAt: request.createdAt,
        message: request.kind + " · " + request.employee.name + " · " + request.date,
      })
    }
  }
  data.notifications = [...reminders, ...data.notifications]
  return { ...data, ...workflow, ...workplace }
}
