import { model, employee, ref, text, date, choice } from "./fields.js"
export const Regularization = model("Regularization", {
  employee,
  date,
  requestType: choice("Missing Check-In", "Missing Check-Out", "Missing Both", "Status Correction"),
  requestedStatus: choice("Present", "Late", "Half Day"),
  requestedCheckIn: { type: String, trim: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  requestedCheckOut: { type: String, trim: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  reason: text,
  status: choice("Pending", "Approved", "Rejected"),
  feedback: { type: String, trim: true, maxLength: 500 },
  decidedBy: { ...ref("User"), required: false },
  decidedAt: Date,
})
