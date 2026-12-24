import { model, employee, text, date, choice } from "./fields.js"
export const Task = model("Task", {
  employee,
  title: text,
  description: String,
  deadline: date,
  priority: choice("Low", "Medium", "High", "Urgent"),
  status: choice("Pending", "In Progress", "Completed"),
  remarks: String,
})
