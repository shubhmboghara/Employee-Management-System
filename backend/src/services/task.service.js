import { Task, Notification, User } from "../models/index.js"
import { transaction } from "../config/db.js"
import { employeeById } from "./employee.service.js"
import { pick, found, check } from "../utils/check.js"
import { own } from "./attendance.service.js"
import { hasPermission, isAdminPortal } from "../middleware/auth.middleware.js"
import { sendEmail, sendBulkEmail } from "./mail.service.js"
const taskMsg = (title) => ("New task • " + title).slice(0, 500)
const taskFilter = (id, employee, title) => ({
  $or: [{ task: id }, { task: { $exists: false }, employee, message: taskMsg(title) }],
})
export const saveTaskService = async (body, user, id) => {
  const admin = isAdminPortal(user)
  let previous = "",
    prevTitle = "",
    prevStatus = "",
    changedFields = false,
    newAssignee = null,
    prevAssignee = null,
    adminEmails = []
  const saved = await transaction(async () => {
    if (admin) check(hasPermission(user, "tasks"), "Permission denied", 403)
    const task = id ? found(await Task.findOne({ _id: id, ...own(user) })) : new Task()
    previous = String(task.employee || "")
    prevTitle = task.title
    prevStatus = task.status
    const prevDeadline = task.deadline
    const prevPriority = task.priority
    const prevDesc = task.description
    const previousNote = task.remarks
    task.set(
      pick(
        body,
        admin ? "employee title description priority deadline status remarks" : "status remarks",
      ),
    )
    const reassigned = previous && previous !== String(task.employee)
    if (reassigned) {
      task.updates = []
      if (task.remarks === previousNote) task.remarks = ""
    }
    const note = body.remarks && task.remarks ? task.remarks : ""
    if (!reassigned && previousNote && !task.updates.length && (note || task.status !== prevStatus)) {
      task.updates.push({ author: "Earlier remark", portal: "Legacy", status: prevStatus, note: previousNote, at: task.updatedAt })
    }
    if (id && (note || (!reassigned && task.status !== prevStatus))) {
      task.updates.push({
        author: user.name,
        portal: admin ? "Admin" : "Employee",
        status: task.status,
        note,
      })
      // Keep dashboard responses bounded to the current assignment's recent activity.
      if (task.updates.length > 20) task.updates = task.updates.slice(-20)
      if (admin && note && !reassigned)
        await Notification.create({
          employee: task.employee,
          task: task.id,
          category: "task",
          message: ("New feedback • " + task.title).slice(0, 500),
        })
    }
    const result = await task.save()
    if (String(result.employee) !== previous) {
      newAssignee = await employeeById(result.employee)
      if (previous) {
        prevAssignee = await User.findById(previous).select("name email")
        await Notification.deleteMany({
          employee: previous,
          ...taskFilter(result.id, previous, prevTitle),
        })
      }
      await Notification.create({
        employee: result.employee,
        task: result.id,
        category: "task",
        message: taskMsg(result.title),
      })
    } else if (admin) {
      if (prevTitle && result.title !== prevTitle) {
        await Notification.updateMany(
          { employee: result.employee, ...taskFilter(result.id, result.employee, prevTitle) },
          { message: taskMsg(result.title) },
          { runValidators: true },
        )
      }
      changedFields =
        result.title !== prevTitle ||
        result.deadline !== prevDeadline ||
        result.priority !== prevPriority ||
        result.description !== prevDesc ||
        result.status !== prevStatus
      if (changedFields) newAssignee = await User.findById(result.employee).select("name email")
    } else if (result.status === "Completed" && prevStatus !== "Completed") {
      const admins = await User.find({
        role: "Admin",
        active: true,
        $or: [{ isSuperAdmin: true }, { permissions: "tasks" }],
      }).select("email")
      adminEmails = admins.map((a) => a.email)
    }
    return result
  })
  if (newAssignee?.email && String(saved.employee) !== previous) {
    await sendEmail({
      to: newAssignee.email,
      subject: "EMS • New task: " + saved.title,
      text:
        "Hi " +
        newAssignee.name +
        ",\n\nYou have been assigned a task:\nTitle: " +
        saved.title +
        "\nPriority: " +
        saved.priority +
        "\nDeadline: " +
        saved.deadline +
        (saved.description ? "\nDetails: " + saved.description : ""),
    })
    if (prevAssignee?.email)
      await sendEmail({
        to: prevAssignee.email,
        subject: "EMS • Task reassigned: " + prevTitle,
        text:
          "Hi " +
          prevAssignee.name +
          ",\n\nThe task \"" +
          prevTitle +
          "\" has been reassigned to another team member.",
      })
  } else if (admin && changedFields && newAssignee?.email) {
    await sendEmail({
      to: newAssignee.email,
      subject: "EMS • Task updated: " + saved.title,
      text:
        "Hi " +
        newAssignee.name +
        ",\n\nYour assigned task was updated:\nTitle: " +
        saved.title +
        "\nPriority: " +
        saved.priority +
        "\nDeadline: " +
        saved.deadline +
        "\nStatus: " +
        saved.status,
    })
  } else if (!admin && adminEmails.length) {
    await sendBulkEmail(adminEmails, {
      subject: "EMS • Task completed: " + saved.title,
      text:
        user.name +
        " marked \"" +
        saved.title +
        "\" as Completed." +
        (saved.remarks ? "\nRemarks: " + saved.remarks : ""),
    })
  }
  return saved
}
export const deleteTaskService = async (body, user, id) => {
  let assignee = null
  const deleted = await transaction(async () => {
    const result = found(await Task.findByIdAndDelete(id))
    assignee = await User.findById(result.employee).select("name email")
    await Notification.deleteMany(taskFilter(id, result.employee, result.title))
    return result
  })
  if (assignee?.email && deleted.status !== "Completed")
    await sendEmail({
      to: assignee.email,
      subject: "EMS • Task removed: " + deleted.title,
      text:
        "Hi " +
        assignee.name +
        ",\n\nThe task \"" +
        deleted.title +
        "\" has been removed by an administrator.",
    })
  return deleted
}
