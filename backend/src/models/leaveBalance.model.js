import { model, employee, money } from "./fields.js"
const balance = { ...money, max: 365 }
export const LeaveBalance = model("LeaveBalance", {
  employee: { ...employee, unique: true },
  casual: { ...balance, default: 12 },
  sick: { ...balance, default: 8 },
  paid: { ...balance, default: 15 },
  revision: Number,
})
