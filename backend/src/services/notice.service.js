import { Announcement, Notification, User, Holiday } from "../models/index.js"
import { transaction } from "../config/db.js"
import { today, shift, validDate } from "../utils/date.js"
import { found, pick, check } from "../utils/check.js"
import { sendBulkEmail } from "./mail.service.js"
const annMsg = (title) => ("Announcement • " + title).slice(0, 500)
const isTomorrow = (date) => date === shift(today(), 1)
const activeUsers = () =>
  User.find({
    active: true,
    $or: [{ role: "Employee" }, { employeeId: { $exists: true, $ne: null } }],
  })
    .select("_id email")
    .lean()
export const noticeService = (Model) => ({
  list: () => Model.find().sort(Model === Holiday ? { date: 1 } : { createdAt: -1 }),
  save: async (body, user, id) => {
    let recipients = [],
      prevTitle = "",
      prevDate = ""
    const result = await transaction(async () => {
      const fields = pick(body, Model === Holiday ? "title date" : "title message")
      if (Model === Holiday && fields.date !== undefined)
        check(validDate(fields.date) && fields.date >= today(), "Use today or a future holiday date")
      if (id) {
        if (Model === Holiday) {
          const prev = found(await Model.findById(id).lean())
          prevTitle = prev.title
          prevDate = prev.date
        }
        const updated = found(
          await Model.findByIdAndUpdate(id, fields, {
            returnDocument: "after",
            runValidators: true,
          }),
        )
        if (Model === Announcement && fields.title !== undefined)
          await Notification.updateMany(
            { announcement: id },
            { message: annMsg(updated.title) },
            { runValidators: true },
          )
        if (Model === Holiday && (updated.title !== prevTitle || updated.date !== prevDate))
          recipients = (await activeUsers()).map((u) => u.email)
        return updated
      }
      const created = await Model.create(fields)
      const users = await activeUsers()
      recipients = users.map((u) => u.email)
      if (Model === Announcement && users.length)
        await Notification.insertMany(
          users.map((e) => ({
            employee: e._id,
            announcement: created.id,
            category: "announcement",
            message: annMsg(created.title),
          })),
        )
      return created
    })
    if (recipients.length) {
      if (!id && Model === Announcement)
        await sendBulkEmail(recipients, {
          subject: "EMS • Announcement: " + result.title,
          text: result.title + "\n\n" + (result.message || ""),
        })
      else if (!id && Model === Holiday && isTomorrow(result.date))
        await sendBulkEmail(recipients, {
          subject: "EMS • Holiday Reminder: " + result.title + " (" + result.date + ")",
          text: "Reminder: Tomorrow (" + result.date + ") is a company holiday for " + result.title + ".",
        })
      else if (id && Model === Holiday && isTomorrow(result.date))
        await sendBulkEmail(recipients, {
          subject: "EMS • Holiday updated: " + result.title + " (" + result.date + ")",
          text:
            "A company holiday has been updated.\nTitle: " +
            result.title +
            "\nDate: " +
            result.date +
            (prevDate && prevDate !== result.date ? " (was " + prevDate + ")" : ""),
        })
    }
    return result
  },
  remove: async (body, user, id) => {
    let recipients = []
    const deleted = await transaction(async () => {
      const removed = found(await Model.findByIdAndDelete(id))
      if (Model === Announcement) await Notification.deleteMany({ announcement: id })
      if (Model === Holiday) recipients = (await activeUsers()).map((u) => u.email)
      return removed
    })
    if (Model === Holiday && recipients.length)
      await sendBulkEmail(recipients, {
        subject: "EMS • Holiday cancelled: " + deleted.title + " (" + deleted.date + ")",
        text:
          "The previously scheduled company holiday has been removed:\n" +
          deleted.title +
          " (" +
          deleted.date +
          ").",
      })
    return deleted
  },
})
export const readService = async (body, user, id) =>
  found(
    await Notification.findOneAndUpdate(
      { _id: id, employee: user.id },
      { read: true },
      { returnDocument: "after" },
    ),
  )
export const readAllService = (body, user) =>
  Notification.updateMany({ employee: user.id, read: false }, { read: true })
export const listNotifications = (body, user) =>
  Notification.find({ employee: user.id }).sort({ createdAt: -1 })
