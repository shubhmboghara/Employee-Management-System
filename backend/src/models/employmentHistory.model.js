import mongoose from "mongoose"
import { model, employee, ref, text, date, choice } from "./fields.js"
export const EmploymentHistory = model("EmploymentHistory", {
  employee,
  type: choice(
    "Joined",
    "Department Transfer",
    "Designation Change",
    "Salary Revision",
    "Employment Type Change",
    "Status Change",
    "Promotion",
    "Demotion",
  ),
  effectiveDate: date,
  fromValue: { type: String, trim: true, maxLength: 300 },
  toValue: { type: String, trim: true, maxLength: 300 },
  fromAmount: Number,
  toAmount: Number,
  reason: { type: String, trim: true, maxLength: 500 },
  changedBy: { ...ref("User"), required: false },
  actorName: { type: String, trim: true, maxLength: 200 },
  meta: { type: mongoose.Schema.Types.Mixed },
})
