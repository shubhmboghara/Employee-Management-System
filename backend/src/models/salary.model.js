import { model, employee, text, money, choice, ref } from "./fields.js"
const amounts = {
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
}

export const SalaryDraft = model(
  "SalaryDraft",
  {
    ...amounts,
    preparedBy: ref("User"),
  },
  { employee: 1, month: 1 },
)

export const Salary = model(
  "Salary",
  {
    ...amounts,
    status: choice("Pending", "Paid"),
    paidAt: Date,
    reference: { type: String, trim: true, maxLength: 100 },
    approvedBy: { ...ref("User"), required: false },
  },
  { employee: 1, month: 1 },
)
