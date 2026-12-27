import { model, employee, text, date, choice } from "./fields.js"
export const Task = model("Task", {
  employee,
  title: text,
  description: { type: String, trim: true, maxLength: 2000 },
  deadline: date,
  priority: choice("Low", "Medium", "High", "Urgent"),
  status: choice("Pending", "In Progress", "Completed"),
  updates: [{
    _id: false,
    author: text,
    portal: choice("Employee", "Admin", "Legacy"),
    status: choice("Pending", "In Progress", "Completed"),
    note: { type: String, trim: true, maxLength: 1000 },
    at: { type: Date, default: Date.now },
  }],
  remarks: { type: String, trim: true, maxLength: 1000 },
})
