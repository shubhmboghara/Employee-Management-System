import { Task, Notification } from "../models/index.js"
import { transaction } from "../config/db.js"
import { employeeById } from "./employee.service.js"
import { pick, found, check } from "../utils/check.js"
import { own } from "./attendance.service.js"
import { hasPermission } from "../middleware/auth.middleware.js"
export const saveTaskService = (body, user, id) =>
  transaction(async () => {
    const admin = user.role === "Admin"
    if (admin) check(hasPermission(user, "tasks"), "Permission denied", 403)
    const task = id ? found(await Task.findOne({ _id: id, ...own(user) })) : new Task()
    const previous = String(task.employee)
    task.set(
      pick(
        body,
        admin ? "employee title description priority deadline status remarks" : "status remarks",
      ),
    )
    if (String(task.employee) !== previous) {
      await employeeById(task.employee)
      await Notification.create({ employee: task.employee, message: "New task • " + task.title })
    }
    return task.save()
  })
export const deleteTaskService = async (body, user, id) => found(await Task.findByIdAndDelete(id))
