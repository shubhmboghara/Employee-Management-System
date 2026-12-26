import mongoose from "mongoose"
import { model, ref, text } from "./fields.js"
const changeSchema = new mongoose.Schema(
  {
    field: { type: String, required: true, maxLength: 100 },
    from: { type: mongoose.Schema.Types.Mixed },
    to: { type: mongoose.Schema.Types.Mixed },
  },
  { _id: false },
)
export const AuditLog = model("AuditLog", {
  actor: { ...ref("User"), required: false },
  actorName: { type: String, trim: true, default: "System", maxLength: 200 },
  actorRole: { type: String, trim: true, default: "System", maxLength: 40 },
  action: text,
  module: { type: String, trim: true, required: true, maxLength: 60 },
  targetType: { type: String, trim: true, maxLength: 60 },
  targetId: { type: String, trim: true, maxLength: 60 },
  targetLabel: { type: String, trim: true, maxLength: 300 },
  summary: text,
  changes: { type: [changeSchema], default: [] },
})
