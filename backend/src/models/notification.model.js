import { model, employee } from "./fields.js"
export const Notification = model("Notification", {
  employee,
  message: String,
  read: { type: Boolean, default: false },
})
