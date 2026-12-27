import { SalaryDraft } from "../models/salary.model.js"
import { audit } from "./audit.service.js"
import PDFDocument from "pdfkit"
import { Salary, Notification, User } from "../models/index.js"
import { transaction } from "../config/db.js"
import { check, found } from "../utils/check.js"
import { employeeById } from "./employee.service.js"
import { hasPermission, isAdminPortal } from "../middleware/auth.middleware.js"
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
  doc.roundedRect(48, cardTop, contentWidth, 68, 8).fillAndStroke("#f8fafc", "#e2e8f0")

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
      .text(
        "INR " + Number(record[row.key] || 0).toLocaleString("en-IN"),
        64,
        y + (row.highlight ? 10 : 8),
        {
          width: contentWidth - 32,
          align: "right",
        },
      )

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
      { width: contentWidth, align: "center" },
    )

  doc.end()
  return result
}
export const generateSalaryService = async (
  { employee, month, allowances = 0, bonus = 0, deductions = 0 },
  user,
) => {
  return transaction(async () => {
    check(/^\d{4}-(0[1-9]|1[012])$/.test(month), "Invalid month format (use YYYY-MM)")
    check(month <= today().slice(0, 7), "Cannot generate salary for a future month")
    const { name, employeeId, basicSalary, joiningDate } = await employeeById(employee)
    check(!(await Salary.exists({ employee, month })), "Already finalized", 409)
    check(month >= joiningDate.slice(0, 7), "Month precedes joining date")
    const a = parseAmount(allowances, "allowances")
    const b = parseAmount(bonus, "bonus")
    const d = parseAmount(deductions, "deductions")
    const gross = basicSalary + a + b
    check(gross <= 1e9, "Gross salary exceeds maximum allowed amount")
    check(gross >= d, "Deductions exceed gross salary")
    const draft = await SalaryDraft.create({
      preparedBy: user.id,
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
    await audit(user, employee, "payroll", "Draft created", month + " · " + draft.net)
    return draft
  })
}

export const finalizeService = async ({ decision }, user, id) => {
  check(["Approve", "Discard"].includes(decision))
  let empEmail = ""
  const salary = await transaction(async () => {
    const draft = found(await SalaryDraft.findOneAndDelete({ _id: id }).lean())
    const { employee, month, preparedBy, ...values } = draft
    await audit(user, employee, "payroll", decision + " draft", month + " · " + draft.net)
    if (decision === "Discard") return null
    check(
      String(employee) !== user.id && (user.isSuperAdmin || String(preparedBy) !== user.id),
      "A different payroll administrator must approve",
      403,
    )
    const emp = await employeeById(employee)
    check(
      emp.basicSalary === draft.basicSalary && emp.joiningDate.slice(0, 7) <= month,
      "Employment details changed. Discard and regenerate.",
      409,
    )
    empEmail = emp.email
    const created = await Salary.create({
      ...values,
      employee,
      month,
      name: emp.name,
      approvedBy: user.id,
      createdAt: new Date(),
    })
    await Notification.create({
      employee,
      category: "salary",
      message: "Salary slip ready for " + month,
    })
    return created
  })
  if (!salary) return null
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
  check(String(existing.employee) !== user.id, "Cannot mark your own pay", 403)
  const reference = String(body.reference || "").trim()
  check(reference.length <= 100, "Reference too long")
  const updated = await transaction(async () => {
    const paid = await Salary.findOneAndUpdate(
      { _id: id, status: "Pending" },
      { status: "Paid", paidAt: new Date(), reference },
      { returnDocument: "after" },
    )
    check(paid, "Salary already paid", 409)
    await audit(user, paid.employee, "payroll", "Payment recorded", paid.month + " · " + paid.net)
    return paid
  })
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
  const admin = isAdminPortal(user)
  const canAll = admin && (hasPermission(user, "salary") || hasPermission(user, "reports"))
  const filter = !admin
    ? { _id: id, employee: user.id }
    : canAll
      ? { _id: id }
      : { _id: id, employee: user.id }
  const record = await Salary.findOne(filter)
  if (!record && admin && !canAll) check(false, "Permission denied", 403)
  found(record)
  return (await buildSlipPdf(record)).toString("base64")
}
