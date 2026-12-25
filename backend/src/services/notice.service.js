import { Announcement, Notification, User, Holiday } from "../models/index.js"
import { transaction } from "../config/db.js"
import { found, pick } from "../utils/check.js"
export const noticeService = (Model) => ({
  list: () => Model.find().sort({ createdAt: -1 }),
  save: (body, user, id) =>
    transaction(async () => {
      const fields = pick(body, Model === Holiday ? "title date" : "title message")
      if (id)
        return found(
          await Model.findByIdAndUpdate(id, fields, {
            returnDocument: "after",
            runValidators: true,
          }),
        )
      const result = await Model.create(fields)
      if (Model === Announcement) {
        const employees = await User.find({ role: "Employee", active: true }).select("_id")
        await Notification.insertMany(
          employees.map((e) => ({
            employee: e.id,
            category: "announcement",
            message: "Announcement • " + result.title,
          })),
        )
      }
      return result
    }),
  remove: async (body, user, id) => found(await Model.findByIdAndDelete(id)),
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
