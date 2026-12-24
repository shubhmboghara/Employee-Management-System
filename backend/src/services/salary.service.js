import PDFDocument from "pdfkit"
import { Salary, Notification } from "../models/index.js"
import { transaction } from "../config/db.js"
import { check, found } from "../utils/check.js"
import { employeeById } from "./employee.service.js"
import { own } from "./attendance.service.js"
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
    const gross = basicSalary + Number(allowances) + Number(bonus)
    check(gross >= Number(deductions), "Deductions exceed gross salary")
    const salary = await Salary.create({
      employee,
      month,
      name,
      employeeId,
      basicSalary,
      allowances,
      bonus,
      deductions,
      gross,
      net: gross - deductions,
    })
    await Notification.create({ employee, message: "Salary slip ready for " + month })
    return salary
  })
export const paidService = async (body, user, id) =>
  found(
    await Salary.findOneAndUpdate(
      { _id: id, status: "Pending" },
      { status: "Paid", paidAt: new Date() },
      { returnDocument: "after" },
    ),
  )
export const slipService = async (body, user, id) => {
  const record = found(await Salary.findOne({ _id: id, ...own(user) }))
  const doc = new PDFDocument({ margin: 54, size: "A4" })
  const chunks = []
  doc.on("data", (chunk) => chunks.push(chunk))
  const result = new Promise((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks).toString("base64")))
    doc.on("error", reject)
  })
  doc.fillColor("#006A40").fontSize(24).text("Grove    /    Salary slip").moveDown()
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
