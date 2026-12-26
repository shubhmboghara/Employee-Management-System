import { model, employee, ref } from "./fields.js"
export const Notification = model("Notification", {
  employee,
  message: { type: String, trim: true, maxLength: 500 },
  read: { type: Boolean, default: false },
  task: { ...ref("Task"), required: false },
  announcement: { ...ref("Announcement"), required: false },
  category: { type: String, trim: true, maxLength: 40 },
})
