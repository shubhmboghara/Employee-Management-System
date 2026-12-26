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
const formatMonthLabel = (ym) => {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return String(ym || "—")
  return new Date(ym + "-01T00:00:00Z").toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })
}
const formatDateLabel = (value) => {
  if (!value) return "—"
  const d = new Date(typeof value === "string" && value.length === 10 ? value + "T00:00:00Z" : value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: typeof value === "string" && value.length === 10 ? "UTC" : "Asia/Kolkata",
  })
}
const amountInWords = (value) => {
  const n = Math.floor(Math.max(0, Number(value || 0)))
  if (n === 0) return "Rupees Zero Only"
  const ones = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ]
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]
  const twoDigits = (x) => (x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? " " + ones[x % 10] : ""))
  const threeDigits = (x) =>
    (x >= 100 ? ones[Math.floor(x / 100)] + " Hundred" + (x % 100 ? " " : "") : "") + twoDigits(x % 100)
  const parts = []
  const crore = Math.floor(n / 1e7)
  const lakh = Math.floor((n % 1e7) / 1e5)
  const thousand = Math.floor((n % 1e5) / 1e3)
  const rest = n % 1e3
  if (crore) parts.push(threeDigits(crore) + " Crore")
  if (lakh) parts.push(twoDigits(lakh) + " Lakh")
  if (thousand) parts.push(twoDigits(thousand) + " Thousand")
  if (rest) parts.push(threeDigits(rest))
  return "Rupees " + parts.join(" ") + " Only"
}
export const buildSlipPdf = (record, empInfo = null) => {
  const doc = new PDFDocument({ margin: 0, size: "A4" })
  const chunks = []
  doc.on("data", (chunk) => chunks.push(chunk))
  const result = new Promise((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)))
    doc.on("error", reject)
  })
  const pageW = 595.28
  const pageH = 841.89
  const left = 40
  const contentW = pageW - left * 2
  const monthLabel = formatMonthLabel(record.month)
  const isPaid = record.status === "Paid"
  const refCode = "EMS-PAY-" + String(record.month || "").replace("-", "") + "-" + String(record.employeeId || "")

  // Header brand band
  doc.rect(0, 0, pageW, 118).fill("#0F172A")
  doc.rect(0, 114, pageW, 4).fill("#6253DA")

  // Brand emblem box
  doc.roundedRect(left, 34, 42, 42, 10).fill("#6253DA")
  doc
    .fillColor("#FFFFFF")
    .font("Helvetica-Bold")
    .fontSize(13)
    .text("EMS", left, 49, { width: 42, align: "center" })

  doc
    .fillColor("#FFFFFF")
    .font("Helvetica-Bold")
    .fontSize(17)
    .text("Employee Management System", left + 54, 38)
  doc
    .fillColor("#CBD5E1")
    .font("Helvetica")
    .fontSize(10.5)
    .text("Official Monthly Salary Slip", left + 54, 60)

  // Right side period & status badge
  doc
    .fillColor("#94A3B8")
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .text("PAY PERIOD", pageW - left - 150, 32, { width: 150, align: "right" })
  doc
    .fillColor("#FFFFFF")
    .font("Helvetica-Bold")
    .fontSize(14)
    .text(monthLabel, pageW - left - 150, 45, { width: 150, align: "right" })

  const badgeW = 76
  const badgeH = 22
  const badgeX = pageW - left - badgeW
  const badgeY = 70
  doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 11).fill(isPaid ? "#ECFDF5" : "#FFFBEB")
  doc
    .fillColor(isPaid ? "#047857" : "#B45309")
    .font("Helvetica-Bold")
    .fontSize(9.5)
    .text(isPaid ? "PAID" : "PENDING", badgeX, badgeY + 6, { width: badgeW, align: "center" })

  // Employee & slip info card
  let y = 144
  const cardH = 114
  doc.roundedRect(left, y, contentW, cardH, 10).fillAndStroke("#F8FAFC", "#E2E8F0")
  doc
    .fillColor("#475569")
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .text("EMPLOYEE & PAYSLIP DETAILS", left + 16, y + 12)
  doc
    .fillColor("#94A3B8")
    .font("Helvetica")
    .fontSize(8.5)
    .text("Ref: " + refCode, left + 200, y + 12, { width: contentW - 216, align: "right" })
  doc
    .moveTo(left + 16, y + 28)
    .lineTo(left + contentW - 16, y + 28)
    .strokeColor("#E2E8F0")
    .lineWidth(0.75)
    .stroke()

  const col1X = left + 16
  const col2X = left + contentW / 2 + 12
  const drawMeta = (x, rowY, label, val) => {
    doc.fillColor("#64748B").font("Helvetica").fontSize(8.5).text(label, x, rowY)
    doc
      .fillColor("#0F172A")
      .font("Helvetica-Bold")
      .fontSize(9.8)
      .text(String(val || "—"), x, rowY + 12, { width: contentW / 2 - 28, ellipsis: true })
  }
  drawMeta(col1X, y + 38, "Employee Name", record.name)
  drawMeta(col2X, y + 38, "Employee ID", record.employeeId)
  drawMeta(
    col1X,
    y + 72,
    "Department / Role",
    [empInfo?.department?.name, empInfo?.designation?.name].filter(Boolean).join(" · ") ||
      empInfo?.employmentType ||
      "—",
  )
  drawMeta(
    col2X,
    y + 72,
    isPaid ? "Payment Date" : "Payment Status",
    isPaid && record.paidAt ? formatDateLabel(record.paidAt) : record.status + " disbursement",
  )

  // Earnings vs Deductions side-by-side table
  y += cardH + 24
  const gap = 14
  const boxW = (contentW - gap) / 2
  const tblHeaderH = 30
  const rowH = 32
  const earningsRows = [
    ["Basic Salary", record.basicSalary],
    ["Allowances", record.allowances],
    ["Bonus", record.bonus],
  ]
  const deductionRows = [
    ["Deductions", record.deductions],
    ["Tax / Statutory", 0],
    ["Other Recoveries", 0],
  ]
  const tblH = tblHeaderH + earningsRows.length * rowH + 38

  // Left: Earnings
  doc.roundedRect(left, y, boxW, tblH, 10).fillAndStroke("#FFFFFF", "#E2E8F0")
  doc.save()
  doc.roundedRect(left, y, boxW, tblHeaderH, 10).clip()
  doc.rect(left, y, boxW, tblHeaderH).fill("#F1F5F9")
  doc.restore()
  doc
    .fillColor("#0F172A")
    .font("Helvetica-Bold")
    .fontSize(9)
    .text("EARNINGS", left + 14, y + 10)
  doc
    .fillColor("#64748B")
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .text("AMOUNT", left + boxW - 84, y + 10, { width: 70, align: "right" })

  earningsRows.forEach(([label, val], i) => {
    const ry = y + tblHeaderH + i * rowH
    doc
      .moveTo(left, ry)
      .lineTo(left + boxW, ry)
      .strokeColor("#E2E8F0")
      .lineWidth(0.6)
      .stroke()
    doc.fillColor("#334155").font("Helvetica").fontSize(9.8).text(label, left + 14, ry + 11)
    doc
      .fillColor("#0F172A")
      .font("Helvetica-Bold")
      .fontSize(9.8)
      .text(inrText(val), left + boxW - 114, ry + 11, { width: 100, align: "right" })
  })
  const eTotalY = y + tblHeaderH + earningsRows.length * rowH
  doc
    .moveTo(left, eTotalY)
    .lineTo(left + boxW, eTotalY)
    .strokeColor("#CBD5E1")
    .lineWidth(0.9)
    .stroke()
  doc.save()
  doc.roundedRect(left, y, boxW, tblH, 10).clip()
  doc.rect(left + 1, eTotalY + 1, boxW - 2, 36).fill("#F8FAFC")
  doc.restore()
  doc.fillColor("#0F172A").font("Helvetica-Bold").fontSize(10).text("Gross Earnings", left + 14, eTotalY + 13)
  doc
    .fillColor("#047857")
    .font("Helvetica-Bold")
    .fontSize(10.5)
    .text(inrText(record.gross), left + boxW - 114, eTotalY + 13, { width: 100, align: "right" })

  // Right: Deductions
  const rx = left + boxW + gap
  doc.roundedRect(rx, y, boxW, tblH, 10).fillAndStroke("#FFFFFF", "#E2E8F0")
  doc.save()
  doc.roundedRect(rx, y, boxW, tblHeaderH, 10).clip()
  doc.rect(rx, y, boxW, tblHeaderH).fill("#F1F5F9")
  doc.restore()
  doc
    .fillColor("#0F172A")
    .font("Helvetica-Bold")
    .fontSize(9)
    .text("DEDUCTIONS", rx + 14, y + 10)
  doc
    .fillColor("#64748B")
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .text("AMOUNT", rx + boxW - 84, y + 10, { width: 70, align: "right" })

  deductionRows.forEach(([label, val], i) => {
    const ry = y + tblHeaderH + i * rowH
    doc
      .moveTo(rx, ry)
      .lineTo(rx + boxW, ry)
      .strokeColor("#E2E8F0")
      .lineWidth(0.6)
      .stroke()
    doc
      .fillColor(i === 0 ? "#334155" : "#94A3B8")
      .font("Helvetica")
      .fontSize(9.8)
      .text(label, rx + 14, ry + 11)
    doc
      .fillColor(val > 0 ? "#BE123C" : "#64748B")
      .font(i === 0 ? "Helvetica-Bold" : "Helvetica")
      .fontSize(9.8)
      .text(inrText(val), rx + boxW - 114, ry + 11, { width: 100, align: "right" })
  })
  doc
    .moveTo(rx, eTotalY)
    .lineTo(rx + boxW, eTotalY)
    .strokeColor("#CBD5E1")
    .lineWidth(0.9)
    .stroke()
  doc.save()
  doc.roundedRect(rx, y, boxW, tblH, 10).clip()
  doc.rect(rx + 1, eTotalY + 1, boxW - 2, 36).fill("#F8FAFC")
  doc.restore()
  doc
    .fillColor("#0F172A")
    .font("Helvetica-Bold")
    .fontSize(10)
    .text("Total Deductions", rx + 14, eTotalY + 13)
  doc
    .fillColor(record.deductions > 0 ? "#BE123C" : "#475569")
    .font("Helvetica-Bold")
    .fontSize(10.5)
    .text(inrText(record.deductions), rx + boxW - 114, eTotalY + 13, { width: 100, align: "right" })

  // Net Pay hero card
  y += tblH + 22
  const netH = 88
  doc.roundedRect(left, y, contentW, netH, 12).fillAndStroke("#F0EFFF", "#C7D2FE")
  doc.rect(left, y + 10, 5, netH - 20).fill("#6253DA")
  doc
    .fillColor("#4338CA")
    .font("Helvetica-Bold")
    .fontSize(9)
    .text("NET PAYABLE (TAKE-HOME)", left + 22, y + 18)
  doc
    .fillColor("#191D31")
    .font("Helvetica-Bold")
    .fontSize(26)
    .text(inrText(record.net), pageW - left - 220, y + 16, { width: 200, align: "right" })
  doc
    .fillColor("#475569")
    .font("Helvetica")
    .fontSize(9.5)
    .text(amountInWords(record.net), left + 22, y + 54, { width: contentW - 44 })

  // Additional employment note row
  y += netH + 24
  doc.roundedRect(left, y, contentW, 56, 8).fillAndStroke("#FFFFFF", "#E2E8F0")
  const thirdW = contentW / 3
  const drawStrip = (idx, label, val) => {
    const sx = left + idx * thirdW + 14
    if (idx > 0) {
      doc
        .moveTo(left + idx * thirdW, y + 10)
        .lineTo(left + idx * thirdW, y + 46)
        .strokeColor("#E2E8F0")
        .lineWidth(0.75)
        .stroke()
    }
    doc.fillColor("#64748B").font("Helvetica").fontSize(8).text(label, sx, y + 13)
    doc
      .fillColor("#0F172A")
      .font("Helvetica-Bold")
      .fontSize(9.5)
      .text(String(val || "—"), sx, y + 27, { width: thirdW - 24, ellipsis: true })
  }
  drawStrip(0, "EMPLOYEE EMAIL", empInfo?.email || "On file")
  drawStrip(1, "JOINING DATE", empInfo?.joiningDate ? formatDateLabel(empInfo.joiningDate) : "—")
  drawStrip(2, "GENERATED ON", formatDateLabel(new Date()))

  // Footer
  const footerY = pageH - 68
  doc
    .moveTo(left, footerY)
    .lineTo(pageW - left, footerY)
    .strokeColor("#E2E8F0")
    .lineWidth(0.8)
    .stroke()
  doc
    .fillColor("#64748B")
    .font("Helvetica")
    .fontSize(8.5)
    .text(
      "This is a computer-generated salary slip from Employee Management System (EMS) and does not require a physical signature.",
      left,
      footerY + 12,
      { width: contentW, align: "center" },
    )
  doc
    .fillColor("#94A3B8")
    .font("Helvetica")
    .fontSize(8)
    .text("Confidential · Currency: INR · Time zone: Asia/Kolkata", left, footerY + 28, {
      width: contentW,
      align: "center",
    })

  doc.end()
  return result
}
const loadEmpForSlip = (employeeId) =>
  User.findById(employeeId)
    .select("email joiningDate employmentType department designation")
    .populate("department", "name")
    .populate("designation", "name")
    .lean()
    .catch(() => null)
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
  const empInfo = await loadEmpForSlip(employee)
  const pdf = await buildSlipPdf(salary, empInfo).catch(() => null)
  const fileName = (salary.employeeId + "-" + salary.month).replace(/[^a-zA-Z0-9_-]/g, "") + ".pdf"
  const monthLabel = formatMonthLabel(salary.month)
  await sendEmail({
    to: empEmail,
    subject: "EMS • Salary slip ready for " + salary.month,
    text:
      "Hi " +
      salary.name +
      ",\n\nYour salary slip for " +
      monthLabel +
      " is ready.\n\nBasic: " +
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
    meta: {
      badge: "Payroll",
      tone: "brand",
      highlight: {
        label: "Net payable · " + monthLabel,
        value: inrText(salary.net),
        caption: amountInWords(salary.net),
      },
      ...(pdf ? { attachmentLabel: fileName } : {}),
    },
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
  const empInfo = await loadEmpForSlip(updated.employee)
  if (empInfo?.email) {
    const pdf = await buildSlipPdf(updated, empInfo).catch(() => null)
    const fileName =
      (updated.employeeId + "-" + updated.month).replace(/[^a-zA-Z0-9_-]/g, "") + "-paid.pdf"
    const monthLabel = formatMonthLabel(updated.month)
    const paidDate = updated.paidAt.toISOString().slice(0, 10)
    await sendEmail({
      to: empInfo.email,
      subject: "EMS • Salary paid for " + updated.month,
      text:
        "Hi " +
        updated.name +
        ",\n\nYour salary of " +
        inrText(updated.net) +
        " for " +
        monthLabel +
        " has been marked as Paid on " +
        paidDate +
        ".",
      meta: {
        badge: "Paid",
        tone: "success",
        highlight: {
          label: "Salary paid · " + monthLabel,
          value: inrText(updated.net),
          caption: "Marked as Paid on " + formatDateLabel(updated.paidAt),
        },
        rowsTitle: "Payment summary",
        rows: [
          ["Employee", updated.name + " (" + updated.employeeId + ")"],
          ["Pay period", monthLabel],
          ["Gross earnings", inrText(updated.gross)],
          ["Deductions", inrText(updated.deductions)],
          ["Net paid", inrText(updated.net)],
          ["Status", "Paid"],
        ],
        ...(pdf ? { attachmentLabel: fileName } : {}),
      },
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
  const empInfo = await loadEmpForSlip(record.employee)
  return (await buildSlipPdf(record, empInfo)).toString("base64")
}
