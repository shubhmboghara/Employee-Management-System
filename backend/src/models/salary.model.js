import { model, employee, ref, text, money } from "./fields.js"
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
    status: {
      type: String,
      enum: ["Draft", "Pending", "Paid"],
      default: "Pending",
      required: true,
    },
    notes: { type: String, trim: true, maxLength: 500 },
    paymentRef: { type: String, trim: true, maxLength: 120 },
    finalizedAt: Date,
    finalizedBy: { ...ref("User"), required: false },
    paidAt: Date,
    paidBy: { ...ref("User"), required: false },
  },
  { employee: 1, month: 1 },
)
