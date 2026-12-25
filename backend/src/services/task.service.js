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
    const previous = String(task.employee || "")
    const prevTitle = task.title
    task.set(
      pick(
        body,
        admin ? "employee title description priority deadline status remarks" : "status remarks",
      ),
    )
    const saved = await task.save()
    if (String(saved.employee) !== previous) {
      await employeeById(saved.employee)
      if (previous)
        await Notification.deleteMany({
          employee: previous,
          $or: [{ task: saved.id }, { message: "New task • " + prevTitle }],
        })
      await Notification.create({
        employee: saved.employee,
        task: saved.id,
        category: "task",
        message: "New task • " + saved.title,
      })
    } else if (admin && prevTitle && saved.title !== prevTitle) {
      await Notification.updateMany(
        { employee: saved.employee, $or: [{ task: saved.id }, { message: "New task • " + prevTitle }] },
        { message: "New task • " + saved.title },
      )
    }
    return saved
  })
export const deleteTaskService = (body, user, id) =>
  transaction(async () => {
    const deleted = found(await Task.findByIdAndDelete(id))
    await Notification.deleteMany({
      $or: [{ task: id }, { employee: deleted.employee, message: "New task • " + deleted.title }],
    })
    return deleted
  })
