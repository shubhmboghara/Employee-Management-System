import { model, employee, text, date, choice, leaveTypes } from "./fields.js"
export const Leave = model("Leave", {
  leavePolicy: choice("Calendar days", "Working days"),
  employee,
  type: choice(...leaveTypes),
  start: date,
  end: date,
  days: { type: Number, min: 1, max: 366, required: true, validate: Number.isSafeInteger },
  reason: text,
  status: choice("Pending", "Approved", "Rejected", "Cancelled"),
  decidedAt: Date,
  decidedBy: String,
  feedback: { type: String, trim: true, maxLength: 500 },
})
