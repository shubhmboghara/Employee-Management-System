import PDFDocument from "pdfkit"
import { Salary, Notification } from "../models/index.js"
import { transaction } from "../config/db.js"
import { check, found } from "../utils/check.js"
import { employeeById } from "./employee.service.js"
import { own } from "./attendance.service.js"
import { hasPermission } from "../middleware/auth.middleware.js"
const parseAmount = (value, name) => {
  const num = value === "" || value === undefined ? 0 : Number(value)
  check(
    typeof value !== "boolean" && Number.isSafeInteger(num) && num >= 0 && num <= 1e9,
    "Invalid " + name + " amount",
  )
  return num
}
export const generateSalaryService = ({
  employee,
  month,
  allowances = 0,
  bonus = 0,
  deductions = 0,
}) =>
  transaction(async () => {
    const { name, employeeId, basicSalary, joiningDate } = await employeeById(employee)
    check(month >= joiningDate.slice(0, 7), "Month precedes joining date")
    const a = parseAmount(allowances, "allowances")
    const b = parseAmount(bonus, "bonus")
    const d = parseAmount(deductions, "deductions")
    const gross = basicSalary + a + b
    check(gross >= d, "Deductions exceed gross salary")
    const salary = await Salary.create({
      employee,
      month,
      name,
      employeeId,
      basicSalary,
      allowances: a,
      bonus: b,
      deductions: d,
      gross,
      net: gross - d,
    })
    await Notification.create({
      employee,
      category: "salary",
      message: "Salary slip ready for " + month,
    })
    return salary
  })
export const paidService = async (body, user, id) => {
  const existing = found(await Salary.findById(id))
  check(existing.status === "Pending", "Salary already paid", 409)
  return found(
    await Salary.findOneAndUpdate(
      { _id: id, status: "Pending" },
      { status: "Paid", paidAt: new Date() },
      { returnDocument: "after" },
    ),
  )
}
export const slipService = async (body, user, id) => {
  if (user.role === "Admin")
    check(
      hasPermission(user, "salary") || hasPermission(user, "reports"),
      "Permission denied",
      403,
    )
  const record = found(await Salary.findOne({ _id: id, ...own(user) }))
  const doc = new PDFDocument({ margin: 54, size: "A4" })
  const chunks = []
  doc.on("data", (chunk) => chunks.push(chunk))
  const result = new Promise((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks).toString("base64")))
    doc.on("error", reject)
  })
  doc.fillColor("#006A40").fontSize(24).text("EMS    /    Salary slip").moveDown()
  doc
    .fillColor("#182e29")
    .fontSize(14)
    .text(record.name + "    " + record.employeeId)
    .text(record.month + "    |    " + record.status)
    .moveDown(2)
  for (const key of ["basicSalary", "allowances", "bonus", "gross", "deductions", "net"]) {
    doc
      .font(key === "net" ? "Helvetica-Bold" : "Helvetica")
      .text(
        key === "basicSalary" ? "Basic salary" : key[0].toUpperCase() + key.slice(1),
        54,
        doc.y,
        { continued: true },
      )
      .text("INR " + record[key].toLocaleString("en-IN"), { align: "right" })
      .moveDown()
  }
  doc.end()
  return result
}
