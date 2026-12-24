import { model, employee, money } from "./fields.js"
export const LeaveBalance = model("LeaveBalance", {
  employee: { ...employee, unique: true },
  casual: { ...money, default: 12 },
  sick: { ...money, default: 8 },
  paid: { ...money, default: 15 },
  revision: Number,
})
