import PDFDocument from "pdfkit"
import { Salary, Notification, User } from "../models/index.js"
import { transaction } from "../config/db.js"
import { check, found } from "../utils/check.js"
import { employeeById } from "./employee.service.js"
import { hasPermission } from "../middleware/auth.middleware.js"
import { today } from "../utils/date.js"
import { sendEmail, inrText } from "./mail.service.js"
const parseAmount = (value, name) => {
  if (value === "" || value === undefined) return 0
  check(typeof value !== "boolean", "Invalid " + name + " amount")
  if (typeof value === "string") check(/^\d+$/.test(value), "Invalid " + name + " amount")
  const num = Number(value)
  check(Number.isSafeInteger(num) && num >= 0 && num <= 1e9, "Invalid " + name + " amount")
  return num
}
const buildSlipPdf = (record) => {
  const doc = new PDFDocument({ margin: 48, size: "A4" })
  const chunks = []
  doc.on("data", (chunk) => chunks.push(chunk))
  const result = new Promise((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)))
    doc.on("error", reject)
  })

  const pageWidth = doc.page.width
  const contentWidth = pageWidth - 96

  // Header Banner
  doc.rect(0, 0, pageWidth, 88).fill("#0f172a")
  doc.rect(0, 88, pageWidth, 4).fill("#4f46e5")
  doc
    .fillColor("#ffffff")
    .font("Helvetica-Bold")
    .fontSize(20)
    .text("EMS · Employee Management System", 48, 26)
  doc
    .fillColor("#c7d2fe")
    .font("Helvetica")
    .fontSize(11)
    .text("Official Monthly Salary Slip", 48, 54)

  // Employee Info Card
  const cardTop = 114
  doc
    .roundedRect(48, cardTop, contentWidth, 68, 8)
    .fillAndStroke("#f8fafc", "#e2e8f0")

  doc
    .fillColor("#0f172a")
    .font("Helvetica-Bold")
    .fontSize(13)
    .text(record.name || "Employee", 64, cardTop + 14)
  doc
    .fillColor("#475569")
    .font("Helvetica")
    .fontSize(10)
    .text(`Employee ID: ${record.employeeId || "—"}`, 64, cardTop + 34)

  doc
    .fillColor("#0f172a")
    .font("Helvetica-Bold")
    .fontSize(11)
    .text(`Pay Period: ${record.month || "—"}`, 64, cardTop + 14, {
      width: contentWidth - 32,
      align: "right",
    })
  doc
    .fillColor(record.status === "Paid" ? "#059669" : "#d97706")
    .font("Helvetica-Bold")
    .fontSize(10)
    .text(`Status: ${record.status || "Pending"}`, 64, cardTop + 34, {
      width: contentWidth - 32,
      align: "right",
    })

  // Salary Breakdown Table
  let y = cardTop + 92
  doc.rect(48, y, contentWidth, 28).fill("#1e1b4b")
  doc
    .fillColor("#ffffff")
    .font("Helvetica-Bold")
    .fontSize(10)
    .text("SALARY COMPONENT", 64, y + 9)
  doc.text("AMOUNT (INR)", 64, y + 9, { width: contentWidth - 32, align: "right" })

  y += 28
  const rows = [
    { key: "basicSalary", label: "Basic Salary" },
    { key: "allowances", label: "Allowances" },
    { key: "bonus", label: "Bonus" },
    { key: "gross", label: "Gross Salary" },
    { key: "deductions", label: "Deductions" },
    { key: "net", label: "Net Payable Salary", highlight: true },
  ]

  rows.forEach((row, idx) => {
    const rowHeight = row.highlight ? 34 : 28
    const bg = row.highlight ? "#eef2ff" : idx % 2 === 0 ? "#ffffff" : "#f8fafc"
    doc.rect(48, y, contentWidth, rowHeight).fillAndStroke(bg, "#e2e8f0")

    doc
      .fillColor(row.highlight ? "#1e1b4b" : "#1e293b")
      .font(row.highlight ? "Helvetica-Bold" : "Helvetica")
      .fontSize(row.highlight ? 12 : 10.5)
      .text(row.label, 64, y + (row.highlight ? 10 : 8))

    doc
      .fillColor(row.highlight ? "#1e1b4b" : "#0f172a")
      .font(row.highlight ? "Helvetica-Bold" : "Helvetica")
      .fontSize(row.highlight ? 12 : 10.5)
      .text("INR " + Number(record[row.key] || 0).toLocaleString("en-IN"), 64, y + (row.highlight ? 10 : 8), {
        width: contentWidth - 32,
        align: "right",
      })

    y += rowHeight
  })

  // Footer
  doc
    .fillColor("#64748b")
    .font("Helvetica")
    .fontSize(9)
    .text(
      "This is a computer-generated salary slip from Employee Management System (EMS).",
      48,
      y + 32,
      { width: contentWidth, align: "center" }
    )

  doc.end()
  return result
}
export const generateSalaryService = async ({
  employee,
  month,
  allowances = 0,
  bonus = 0,
  deductions = 0,
}) => {
  let empEmail = ""
  const salary = await transaction(async () => {
    check(/^\d{4}-(0[1-9]|1[012])$/.test(month), "Invalid month format (use YYYY-MM)")
    check(month <= today().slice(0, 7), "Cannot generate salary for a future month")
    const { name, email, employeeId, basicSalary, joiningDate } = await employeeById(employee)
    empEmail = email
    check(month >= joiningDate.slice(0, 7), "Month precedes joining date")
    const a = parseAmount(allowances, "allowances")
    const b = parseAmount(bonus, "bonus")
    const d = parseAmount(deductions, "deductions")
    const gross = basicSalary + a + b
    check(gross <= 1e9, "Gross salary exceeds maximum allowed amount")
    check(gross >= d, "Deductions exceed gross salary")
    const created = await Salary.create({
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
    return created
  })
  const pdf = await buildSlipPdf(salary).catch(() => null)
  const fileName = (salary.employeeId + "-" + salary.month).replace(/[^a-zA-Z0-9_-]/g, "") + ".pdf"
  await sendEmail({
    to: empEmail,
    subject: "EMS • Salary slip ready for " + salary.month,
    text:
      "Hi " +
      salary.name +
      ",\n\nYour salary slip for " +
      salary.month +
      " is ready.\nBasic: " +
      inrText(salary.basicSalary) +
      "\nAllowances: " +
      inrText(salary.allowances) +
      "\nBonus: " +
      inrText(salary.bonus) +
      "\nGross: " +
      inrText(salary.gross) +
      "\nDeductions: " +
      inrText(salary.deductions) +
      "\nNet: " +
      inrText(salary.net) +
      "\nStatus: " +
      salary.status,
    ...(pdf
      ? { attachments: [{ filename: fileName, content: pdf, contentType: "application/pdf" }] }
      : {}),
  })
  return salary
}
export const paidService = async (body, user, id) => {
  const existing = found(await Salary.findById(id))
  check(existing.status === "Pending", "Salary already paid", 409)
  const updated = await Salary.findOneAndUpdate(
    { _id: id, status: "Pending" },
    { status: "Paid", paidAt: new Date() },
    { returnDocument: "after" },
  )
  check(updated, "Salary already paid", 409)
  const emp = await User.findById(updated.employee).select("email")
  if (emp?.email) {
    const pdf = await buildSlipPdf(updated).catch(() => null)
    const fileName =
      (updated.employeeId + "-" + updated.month).replace(/[^a-zA-Z0-9_-]/g, "") + "-paid.pdf"
    await sendEmail({
      to: emp.email,
      subject: "EMS • Salary paid for " + updated.month,
      text:
        "Hi " +
        updated.name +
        ",\n\nYour salary of " +
        inrText(updated.net) +
        " for " +
        updated.month +
        " has been marked as Paid on " +
        updated.paidAt.toISOString().slice(0, 10) +
        ".",
      ...(pdf
        ? { attachments: [{ filename: fileName, content: pdf, contentType: "application/pdf" }] }
        : {}),
    })
  }
  return updated
}
export const slipService = async (body, user, id) => {
  const isOwner = user.role !== "Admin"
  const canAll =
    user.role === "Admin" && (hasPermission(user, "salary") || hasPermission(user, "reports"))
  const filter = isOwner
    ? { _id: id, employee: user.id }
    : canAll
      ? { _id: id }
      : { _id: id, employee: user.id }
  const record = await Salary.findOne(filter)
  if (!record && user.role === "Admin" && !canAll) check(false, "Permission denied", 403)
  found(record)
  return (await buildSlipPdf(record)).toString("base64")
}
