import mongoose from "mongoose"
import { validDate } from "../utils/date.js"
export const model = (name, fields, index) => {
  const schema = new mongoose.Schema(fields, { timestamps: true, versionKey: false })
  if (index) schema.index(index, { unique: true })
  return mongoose.model(name, schema)
}
export const ref = (name) => ({ type: mongoose.Schema.Types.ObjectId, ref: name, required: true })
export const employee = ref("User")
export const text = { type: String, trim: true, required: true, maxLength: 500 }
export const date = { ...text, validate: validDate }
export const money = {
  type: Number,
  min: 0,
  max: 1e9,
  default: 0,
  required: true,
  validate: Number.isSafeInteger,
}
export const choice = (...values) => ({
  type: String,
  enum: values,
  default: values[0],
  required: true,
})
export const leaveTypes = ["Casual Leave", "Sick Leave", "Paid Leave", "Unpaid Leave"]
export const adminPermissions = [
  "employees",
  "directory",
  "attendance",
  "leaves",
  "salary",
  "tasks",
  "notices",
  "reports",
  "settings",
]
export const defaultAdminPermissions = adminPermissions.filter((p) => p !== "settings")
export const statuses = [
  "Present",
  "Absent",
  "Late",
  "Half Day",
  "On Leave",
  "Holiday",
  "Weekly Off",
]
