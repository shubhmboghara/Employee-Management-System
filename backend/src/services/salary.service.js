import PDFDocument from "pdfkit"
import { Salary, Notification, User } from "../models/index.js"
import { transaction } from "../config/db.js"
import { check, found } from "../utils/check.js"
import { employeeById } from "./employee.service.js"
import { hasPermission } from "../middleware/auth.middleware.js"
import { today } from "../utils/date.js"
import { sendEmail, inrText } from "./mail.service.js"
import { recordAudit } from "./audit.service.js"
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
    .fillColor(record.status === "Paid" ? "#059669" : record.status === "Draft" ? "#64748b" : "#d97706")
    .font("Helvetica-Bold")
    .fontSize(10)
    .text(`Status: ${record.status === "Draft" ? "DRAFT (Not Finalized)" : record.status || "Pending"}`, 64, cardTop + 34, {
      width: contentWidth - 32,
      align: "right",
    })
  if (record.paymentRef) {
    doc
      .fillColor("#475569")
      .font("Helvetica")
      .fontSize(9)
      .text(`Payment Ref: ${record.paymentRef}`, 64, cardTop + 49, {
        width: contentWidth - 32,
        align: "right",
      })
  }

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
export const generateSalaryService = async (
  {
    employee,
    month,
    allowances = 0,
    bonus = 0,
    deductions = 0,
    status = "Pending",
    notes = "",
  },
  admin,
) => {
  check(["Draft", "Pending"].includes(status), "Status must be Draft or Pending")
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
      status,
      notes: String(notes || "").trim().slice(0, 500) || undefined,
      finalizedAt: status === "Pending" ? new Date() : undefined,
      finalizedBy: status === "Pending" ? admin?.id : undefined,
    })
    if (status === "Pending") {
      await Notification.create({
        employee,
        category: "salary",
        message: "Salary slip ready for " + month,
      })
    }
    await recordAudit({
      actor: admin,
      action: "salary.generate",
      module: "salary",
      targetType: "Salary",
      targetId: created.id,
      targetLabel: name + " · " + month,
      summary:
        "Generated " + status.toLowerCase() + " payroll for " + name + " (" + month + "): " + inrText(created.net),
      changes: [
        { field: "status", from: null, to: status },
        { field: "net", from: null, to: created.net },
      ],
    })
    return created
  })
  if (status === "Pending") {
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
  }
  return salary
}
export const paidService = async (body, user, id) => {
  const existing = found(await Salary.findById(id))
  const hasEdits = ["allowances", "bonus", "deductions", "notes"].some((k) =>
    Object.hasOwn(body, k),
  )
  const targetStatus = body.status
  if (existing.status === "Draft") {
    check(
      targetStatus !== "Paid",
      "Finalize this draft payroll before marking it paid",
      409,
    )
    const a = Object.hasOwn(body, "allowances")
      ? parseAmount(body.allowances, "allowances")
      : existing.allowances
    const b = Object.hasOwn(body, "bonus") ? parseAmount(body.bonus, "bonus") : existing.bonus
    const d = Object.hasOwn(body, "deductions")
      ? parseAmount(body.deductions, "deductions")
      : existing.deductions
    const gross = existing.basicSalary + a + b
    check(gross <= 1e9, "Gross salary exceeds maximum allowed amount")
    check(gross >= d, "Deductions exceed gross salary")
    const finalize = targetStatus === "Pending"
    const nextNotes = Object.hasOwn(body, "notes")
      ? String(body.notes || "").trim().slice(0, 500) || undefined
      : existing.notes
    const updated = await transaction(async () => {
      const saved = await Salary.findOneAndUpdate(
        { _id: id, status: "Draft" },
        {
          allowances: a,
          bonus: b,
          deductions: d,
          gross,
          net: gross - d,
          notes: nextNotes,
          ...(finalize ? { status: "Pending", finalizedAt: new Date(), finalizedBy: user.id } : {}),
        },
        { returnDocument: "after", runValidators: true },
      )
      check(saved, "Draft payroll unavailable", 409)
      if (finalize)
        await Notification.create({
          employee: saved.employee,
          category: "salary",
          message: "Salary slip ready for " + saved.month,
        })
      await recordAudit({
        actor: user,
        action: finalize ? "salary.finalize" : "salary.update",
        module: "salary",
        targetType: "Salary",
        targetId: saved.id,
        targetLabel: saved.name + " · " + saved.month,
        summary:
          (finalize ? "Finalized" : "Updated draft") +
          " payroll for " +
          saved.name +
          " (" +
          saved.month +
          ")",
        changes: [
          { field: "status", from: "Draft", to: saved.status },
          { field: "net", from: existing.net, to: saved.net },
        ],
      })
      return saved
    })
    if (finalize) {
      const emp = await User.findById(updated.employee).select("email")
      if (emp?.email) {
        const pdf = await buildSlipPdf(updated).catch(() => null)
        const fileName =
          (updated.employeeId + "-" + updated.month).replace(/[^a-zA-Z0-9_-]/g, "") + ".pdf"
        await sendEmail({
          to: emp.email,
          subject: "EMS • Salary slip ready for " + updated.month,
          text:
            "Hi " +
            updated.name +
            ",\n\nYour finalized salary slip for " +
            updated.month +
            " is ready.\nNet payable: " +
            inrText(updated.net),
          ...(pdf
            ? { attachments: [{ filename: fileName, content: pdf, contentType: "application/pdf" }] }
            : {}),
        })
      }
    }
    return updated
  }
  if (hasEdits) check(false, "Finalized or paid payroll records cannot be modified", 409)
  check(existing.status === "Pending", "Salary already paid", 409)
  const paymentRef = String(body.paymentRef || "").trim().slice(0, 120) || undefined
  const updated = await Salary.findOneAndUpdate(
    { _id: id, status: "Pending" },
    { status: "Paid", paidAt: new Date(), paidBy: user.id, ...(paymentRef ? { paymentRef } : {}) },
    { returnDocument: "after" },
  )
  check(updated, "Salary already paid", 409)
  await recordAudit({
    actor: user,
    action: "salary.pay",
    module: "salary",
    targetType: "Salary",
    targetId: updated.id,
    targetLabel: updated.name + " · " + updated.month,
    summary: "Marked salary paid for " + updated.name + " (" + updated.month + "): " + inrText(updated.net),
    changes: [
      { field: "status", from: "Pending", to: "Paid" },
      ...(paymentRef ? [{ field: "paymentRef", from: null, to: paymentRef }] : []),
    ],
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
        "." +
        (paymentRef ? "\nPayment Reference: " + paymentRef : ""),
      ...(pdf
        ? { attachments: [{ filename: fileName, content: pdf, contentType: "application/pdf" }] }
        : {}),
    })
  }
  return updated
}
export const deleteDraftSalaryService = async (body, user, id) => {
  const existing = found(await Salary.findById(id))
  check(existing.status === "Draft", "Only draft payroll records can be deleted", 409)
  await Salary.deleteOne({ _id: id, status: "Draft" })
  await recordAudit({
    actor: user,
    action: "salary.delete",
    module: "salary",
    targetType: "Salary",
    targetId: existing.id,
    targetLabel: existing.name + " · " + existing.month,
    summary: "Deleted draft payroll for " + existing.name + " (" + existing.month + ")",
  })
  return { deleted: true }
}
export const slipService = async (body, user, id) => {
  const isOwner = user.role !== "Admin"
  const canAll =
    user.role === "Admin" && (hasPermission(user, "salary") || hasPermission(user, "reports"))
  const filter = isOwner
    ? { _id: id, employee: user.id, status: { $ne: "Draft" } }
    : canAll
      ? { _id: id }
      : { _id: id, employee: user.id, status: { $ne: "Draft" } }
  const record = await Salary.findOne(filter)
  if (!record && user.role === "Admin" && !canAll) check(false, "Permission denied", 403)
  found(record)
  return (await buildSlipPdf(record)).toString("base64")
}
