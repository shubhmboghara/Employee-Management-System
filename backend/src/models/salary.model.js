import { model, employee, text, money, choice } from "./fields.js"
export const Salary = model(
  "Salary",
  {
    employee,
    month: { ...text, match: /^\d{4}-(0[1-9]|1[012])$/ },
    name: text,
    employeeId: text,
    basicSalary: money,
    allowances: money,
    bonus: money,
    deductions: money,
    gross: money,
    net: money,
    status: choice("Pending", "Paid"),
    paidAt: Date,
  },
  { employee: 1, month: 1 },
)
