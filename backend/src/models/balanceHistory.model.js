import mongoose from "mongoose"
import { model, employee, ref, choice } from "./fields.js"
export const BalanceHistory = model("BalanceHistory", {
  employee,
  changedBy: { ...ref("User"), required: false },
  actorName: { type: String, trim: true, maxLength: 200 },
  source: choice("manual", "approval", "cancellation"),
  leave: { ...ref("Leave"), required: false },
  reason: { type: String, trim: true, maxLength: 500 },
  before: { type: mongoose.Schema.Types.Mixed, required: true },
  after: { type: mongoose.Schema.Types.Mixed, required: true },
})
