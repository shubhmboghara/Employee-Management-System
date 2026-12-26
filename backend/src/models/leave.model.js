import mongoose from "mongoose"
import { model, employee, ref, text, date, choice, leaveTypes } from "./fields.js"
const timelineSchema = new mongoose.Schema(
  {
    action: { type: String, trim: true, required: true, maxLength: 60 },
    actor: { ...ref("User"), required: false },
    actorName: { type: String, trim: true, maxLength: 200 },
    role: { type: String, trim: true, maxLength: 40 },
    note: { type: String, trim: true, maxLength: 500 },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
)
const cancelRequestSchema = new mongoose.Schema(
  {
    status: { type: String, enum: ["Pending", "Approved", "Rejected"] },
    reason: { type: String, trim: true, maxLength: 500 },
    requestedAt: Date,
    decidedBy: { ...ref("User"), required: false },
    decidedAt: Date,
    feedback: { type: String, trim: true, maxLength: 500 },
  },
  { _id: false },
)
export const Leave = model("Leave", {
  leavePolicy: choice("Calendar days", "Working days"),
  employee,
  type: choice(...leaveTypes),
  start: date,
  end: date,
  days: { type: Number, min: 1, max: 366, required: true, validate: Number.isSafeInteger },
  reason: text,
  status: choice("Pending", "Approved", "Rejected", "Cancelled"),
  feedback: { type: String, trim: true, maxLength: 500 },
  timeline: { type: [timelineSchema], default: [] },
  cancelRequest: { type: cancelRequestSchema, default: undefined },
})
