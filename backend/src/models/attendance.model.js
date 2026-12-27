import { model, employee, date, choice, ref, statuses } from "./fields.js"
export const Attendance = model(
  "Attendance",
  {
    employee,
    date,
    status: choice(...statuses),
    checkIn: Date,
    scheduledStart: String,
    scheduledEnd: String,
    checkOut: Date,
    reason: { type: String, trim: true, maxLength: 500 },
    leave: { ...ref("Leave"), required: false },
  },
  { employee: 1, date: 1 },
)
