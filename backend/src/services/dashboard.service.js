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
  Regularization,
  EmployeeDocument,
} from "../models/index.js"
import { adminPermissions } from "../models/fields.js"
import { hasPermission } from "../middleware/auth.middleware.js"
import { office, getAllEmployeesService, getAdminsService } from "./employee.service.js"
import { today } from "../utils/date.js"
import { listRecords } from "./attendance.service.js"
import { listRegularizationsService } from "./regularization.service.js"
import { getOnboardingService } from "./onboarding.service.js"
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
  const canReg = !admin || can("attendance")
  data.regularizations = canReg ? await listRegularizationsService({}, user) : []
  if (!admin) {
    data.onboarding = await getOnboardingService({}, user)
  }
  const soon = new Date(Date.parse(data.today) + 30 * 86400000).toISOString().slice(0, 10)
  const docFilter = admin ? {} : { employee: user.id }
  const relevantDocs =
    !admin || can("employees")
      ? await EmployeeDocument.find(docFilter)
          .populate("employee", "name employeeId")
          .select("title category status expiryDate employee createdAt")
          .lean()
      : []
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
    for (const lv of data.leaves.filter((l) => l.status === "Approved" && l.cancelRequest?.status === "Pending"))
      liveAlerts.push({
        _id: "cancel-leave-" + lv._id,
        category: "leave",
        read: false,
        synthetic: true,
        link: can("leaves") ? "/leaves" : "/",
        createdAt: lv.cancelRequest?.requestedAt || lv.updatedAt || lv.createdAt,
        message: "Cancel request • " + (lv.employee?.name || "Employee") + " (" + lv.start + ")",
      })
    for (const reg of data.regularizations.filter((r) => r.status === "Pending"))
      liveAlerts.push({
        _id: "reg-" + reg._id,
        category: "attendance",
        read: false,
        synthetic: true,
        link: "/attendance",
        createdAt: reg.createdAt,
        message: "Attendance request • " + (reg.employee?.name || "Employee") + " (" + reg.date + ")",
      })
    for (const d of relevantDocs.filter((x) => x.status === "Pending"))
      liveAlerts.push({
        _id: "doc-pending-" + d._id,
        category: "document",
        read: false,
        synthetic: true,
        link: "/documents",
        createdAt: d.createdAt,
        message: "Document to verify • " + (d.employee?.name || "Employee") + " (" + d.category + ")",
      })
    for (const d of relevantDocs.filter((x) => x.expiryDate && x.expiryDate <= soon))
      liveAlerts.push({
        _id: "doc-exp-" + d._id,
        category: "document",
        read: false,
        synthetic: true,
        link: "/documents",
        createdAt: d.expiryDate,
        message:
          (d.expiryDate < data.today ? "Expired doc • " : "Expiring doc • ") +
          (d.employee?.name || "Employee") +
          " (" +
          d.title +
          ", " +
          d.expiryDate +
          ")",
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
  } else {
    const liveAlerts = []
    for (const d of relevantDocs.filter((x) => x.expiryDate && x.expiryDate <= soon))
      liveAlerts.push({
        _id: "doc-exp-" + d._id,
        category: "document",
        read: false,
        synthetic: true,
        link: "/documents",
        createdAt: d.expiryDate,
        message:
          (d.expiryDate < data.today ? "Document expired • " : "Document expiring soon • ") +
          d.title +
          " (" +
          d.expiryDate +
          ")",
      })
    const ts = (v) => (v ? new Date(v).getTime() || 0 : 0)
    data.notifications = [...liveAlerts, ...data.notifications].sort(
      (a, b) => ts(b.createdAt) - ts(a.createdAt),
    )
  }
  return data
}
