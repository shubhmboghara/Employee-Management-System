import { model, employee, text, date, money, choice, leaveTypes } from "./fields.js"
export const Leave = model("Leave", {
  employee,
  type: choice(...leaveTypes),
  start: date,
  end: date,
  days: money,
  reason: text,
  status: choice("Pending", "Approved", "Rejected", "Cancelled"),
  feedback: String,
})
