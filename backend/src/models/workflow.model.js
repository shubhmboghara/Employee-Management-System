import { model, date, employee, ref, text, choice } from "./fields.js"

export const Review = model("Review", {
  employee,
  kind: choice("Attendance", "Leave cancellation"),
  date,
  reason: text,
  startTime: String,
  endTime: String,
  leave: { ...ref("Leave"), required: false },
  original: String,
  pendingKey: { type: String, unique: true, sparse: true },
  status: choice("Pending", "Approved", "Rejected"),
  feedback: String,
  reviewer: String,
})

export const FileRecord = model(
  "FileRecord",
  {
    employee,
    category: choice("Identity", "Education", "Employment"),
    expiry: { ...date, required: false },
    image: { type: Buffer, select: false, required: true },
    status: choice("Pending", "Verified", "Rejected"),
    feedback: String,
  },
  { employee: 1, category: 1 },
)

export const Contact = model("Contact", {
  employee: { ...employee, unique: true },
  name: text,
  relationship: text,
  phone: { ...text, match: /^[6-9]\d{9}$/ },
})

export const Event = model("StaffEvent", {
  employee,
  actor: ref("User"),
  area: text,
  action: text,
  detail: String,
})
