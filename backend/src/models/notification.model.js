import { model, employee } from "./fields.js"
export const Notification = model("Notification", {
  employee,
  message: { type: String, trim: true, maxLength: 500 },
  read: { type: Boolean, default: false },
})
