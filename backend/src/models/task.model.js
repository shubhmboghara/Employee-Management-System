import { model, employee, text, date, choice } from "./fields.js"
export const Task = model("Task", {
  employee,
  title: text,
  description: { type: String, trim: true, maxLength: 2000 },
  deadline: date,
  priority: choice("Low", "Medium", "High", "Urgent"),
  status: choice("Pending", "In Progress", "Completed"),
  remarks: { type: String, trim: true, maxLength: 1000 },
})
