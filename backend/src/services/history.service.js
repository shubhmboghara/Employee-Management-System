import {
  BalanceHistory,
  EmploymentHistory,
  Notification,
  User,
} from "../models/index.js"
import { transaction } from "../config/db.js"
import { check } from "../utils/check.js"
import { today, validDate } from "../utils/date.js"
import { hasPermission } from "../middleware/auth.middleware.js"
import { employeeById } from "./employee.service.js"
import { recordAudit } from "./audit.service.js"
import { sendEmail, inrText } from "./mail.service.js"
export const recordHistory = ({
  employee,
  type,
  effectiveDate = today(),
  fromValue = "",
  toValue = "",
  fromAmount,
  toAmount,
  reason = "",
  actor,
  meta,
}) =>
  EmploymentHistory.create({
    employee,
    type,
    effectiveDate: validDate(effectiveDate) ? effectiveDate : today(),
    fromValue: fromValue ? String(fromValue).slice(0, 300) : undefined,
    toValue: toValue ? String(toValue).slice(0, 300) : undefined,
    fromAmount: typeof fromAmount === "number" ? fromAmount : undefined,
    toAmount: typeof toAmount === "number" ? toAmount : undefined,
    reason: reason ? String(reason).slice(0, 500) : undefined,
    changedBy: actor?._id || actor?.id || undefined,
    actorName: String(actor?.name || "System").slice(0, 200),
    meta,
  })
export const listHistoryService = async (query, user, id) => {
  const targetId = id || String(user.id)
  check(/^[a-f\d]{24}$/i.test(targetId), "Invalid employee ID")
  if (user.role === "Admin") {
    const canView =
      hasPermission(user, "employees") ||
      (query?.type === "Salary Revision" && hasPermission(user, "salary"))
    check(canView, "Permission denied", 403)
  } else {
    check(targetId === String(user.id), "Record unavailable", 404)
  }
  const filter = { employee: targetId }
  if (query?.type) filter.type = String(query.type)
  return EmploymentHistory.find(filter)
    .sort({ effectiveDate: -1, createdAt: -1 })
    .lean()
}
export const listAllRevisionsService = async (query, user) => {
  const filter = { type: "Salary Revision" }
  if (user.role !== "Admin") filter.employee = user.id
  else check(hasPermission(user, "salary") || hasPermission(user, "employees"), "Permission denied", 403)
  return EmploymentHistory.find(filter)
    .populate("employee", "name employeeId department image")
    .sort({ effectiveDate: -1, createdAt: -1 })
    .lean()
}
export const createSalaryRevisionService = async (body, admin, employeeId) => {
  check(typeof body.newSalary !== "boolean", "Invalid salary amount")
  const raw = body.newSalary
  if (typeof raw === "string") check(/^\d+$/.test(raw.trim()), "Enter a whole rupee amount")
  const newSalary = Number(raw)
  check(Number.isSafeInteger(newSalary) && newSalary >= 0 && newSalary <= 1e9, "Invalid salary amount")
  const effectiveDate = String(body.effectiveDate || today()).trim()
  check(validDate(effectiveDate), "Provide a valid effective date")
  const reason = String(body.reason || "").trim()
  check(reason.length >= 2, "Provide a reason for the salary revision")
  let empEmail = "",
    empName = "",
    prevSalary = 0
  const result = await transaction(async () => {
    const emp = await employeeById(employeeId, false)
    prevSalary = emp.basicSalary || 0
    check(newSalary !== prevSalary, "New salary matches the current basic salary")
    empEmail = emp.email
    empName = emp.name
    emp.basicSalary = newSalary
    await emp.save()
    const entry = await recordHistory({
      employee: emp._id,
      type: "Salary Revision",
      effectiveDate,
      fromValue: inrText(prevSalary),
      toValue: inrText(newSalary),
      fromAmount: prevSalary,
      toAmount: newSalary,
      reason,
      actor: admin,
    })
    await Notification.create({
      employee: emp._id,
      category: "salary",
      message: (
        "Salary revision • " +
        inrText(prevSalary) +
        " → " +
        inrText(newSalary) +
        " (effective " +
        effectiveDate +
        ")"
      ).slice(0, 500),
    })
    await recordAudit({
      actor: admin,
      action: "salary.revision",
      module: "salary",
      targetType: "User",
      targetId: emp.id,
      targetLabel: emp.name + " (" + emp.employeeId + ")",
      summary:
        "Revised salary for " +
        emp.name +
        " from " +
        inrText(prevSalary) +
        " to " +
        inrText(newSalary),
      changes: [
        { field: "basicSalary", from: prevSalary, to: newSalary },
        { field: "effectiveDate", from: null, to: effectiveDate },
        { field: "reason", from: null, to: reason },
      ],
    })
    return { employee: emp, revision: entry }
  })
  if (empEmail)
    await sendEmail({
      to: empEmail,
      subject: "EMS • Salary revision (" + effectiveDate + ")",
      text:
        "Hi " +
        empName +
        ",\n\nYour basic salary has been revised.\nPrevious: " +
        inrText(prevSalary) +
        "\nNew: " +
        inrText(newSalary) +
        "\nEffective date: " +
        effectiveDate +
        "\nReason: " +
        reason,
    })
  return result
}
export const listBalanceHistoryService = async (query, user) => {
  const filter = user.role === "Admin" ? {} : { employee: user.id }
  if (user.role === "Admin" && query?.employee) {
    check(/^[a-f\d]{24}$/i.test(query.employee), "Invalid employee ID")
    filter.employee = query.employee
  }
  return BalanceHistory.find(filter)
    .populate("employee", "name employeeId department image")
    .sort({ createdAt: -1 })
    .limit(200)
    .lean()
}
export const recordBalanceHistory = ({
  employee,
  actor,
  source,
  leave,
  reason = "",
  before,
  after,
}) =>
  BalanceHistory.create({
    employee,
    changedBy: actor?._id || actor?.id || undefined,
    actorName: String(actor?.name || "System").slice(0, 200),
    source,
    leave: leave || undefined,
    reason: reason ? String(reason).slice(0, 500) : undefined,
    before: { casual: before.casual, sick: before.sick, paid: before.paid },
    after: { casual: after.casual, sick: after.sick, paid: after.paid },
  })
