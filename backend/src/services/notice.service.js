import { Announcement, Notification, User, Holiday } from "../models/index.js"
import { transaction } from "../config/db.js"
import { found, pick } from "../utils/check.js"
import { sendBulkEmail } from "./mail.service.js"
const annMsg = (title) => ("Announcement • " + title).slice(0, 500)
export const noticeService = (Model) => ({
  list: () => Model.find().sort(Model === Holiday ? { date: 1 } : { createdAt: -1 }),
  save: async (body, user, id) => {
    let recipients = []
    const result = await transaction(async () => {
      const fields = pick(body, Model === Holiday ? "title date" : "title message")
      if (id) {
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
        return updated
      }
      const created = await Model.create(fields)
      const users = await User.find({
        active: true,
        $or: [{ role: "Employee" }, { employeeId: { $exists: true, $ne: null } }],
      }).select("_id email")
      recipients = users.map((u) => u.email)
      if (Model === Announcement && users.length)
        await Notification.insertMany(
          users.map((e) => ({
            employee: e.id,
            announcement: created.id,
            category: "announcement",
            message: annMsg(created.title),
          })),
        )
      return created
    })
    if (!id && recipients.length) {
      if (Model === Announcement)
        await sendBulkEmail(recipients, {
          subject: "EMS • Announcement: " + result.title,
          text: result.title + "\n\n" + (result.message || ""),
        })
      else if (Model === Holiday)
        await sendBulkEmail(recipients, {
          subject: "EMS • Holiday added: " + result.title + " (" + result.date + ")",
          text: "A company holiday has been scheduled:\n" + result.title + " on " + result.date + ".",
        })
    }
    return result
  },
  remove: (body, user, id) =>
    transaction(async () => {
      const deleted = found(await Model.findByIdAndDelete(id))
      if (Model === Announcement) await Notification.deleteMany({ announcement: id })
      return deleted
    }),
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
