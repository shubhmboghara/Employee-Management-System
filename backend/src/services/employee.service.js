import { User, Department, Designation, Settings, LeaveBalance, Notification, OTP } from "../models/index.js"
import { adminPermissions, defaultAdminPermissions } from "../models/fields.js"
import { transaction } from "../config/db.js"
import { check, pick, found } from "../utils/check.js"
import { sendCode } from "./auth.service.js"
import { appUrlForRole, sendEmail, inrText } from "./mail.service.js"
import { today } from "../utils/date.js"
import { recordAudit } from "./audit.service.js"
import { recordHistory } from "./history.service.js"
import { ensureOnboardingItems } from "./onboarding.service.js"
export const getAllEmployeesService = () =>
  User.find({ role: "Employee" }).populate("department designation").sort({ createdAt: -1 }).lean()
export const getAdminsService = () =>
  User.find({ role: "Admin" }).populate("department designation").sort({ createdAt: -1 }).lean()
const parsePermissions = (raw, fallback) => {
  if (raw === undefined) return fallback
  check(typeof raw === "string", "Invalid permissions")
  const list = [...new Set(raw.split(",").map((p) => p.trim()).filter(Boolean))]
  check(
    list.every((p) => adminPermissions.includes(p)),
    "Invalid permission key",
  )
  return list
}
export const promoteEmployeeService = async (body, superAdmin, id) => {
  const updated = await transaction(async () => {
    const account = found(await User.findById(id))
    check(account.role === "Employee", "User is already an admin", 409)
    check(account.active, "Reactivate employee before promoting to admin")
    check(account.verified, "Employee must activate their account before becoming an admin")
    account.role = "Admin"
    account.isSuperAdmin = false
    account.permissions = parsePermissions(body.permissions, defaultAdminPermissions)
    account.session = null
    await account.save()
    await Notification.create({
      employee: account.id,
      category: "role",
      message: "Your account has been promoted to Admin",
    })
    await recordHistory({
      employee: account._id,
      type: "Promotion",
      fromValue: "Employee",
      toValue: "Admin",
      reason: "Promoted to Admin Console",
      actor: superAdmin,
    })
    await recordAudit({
      actor: superAdmin,
      action: "employee.promote",
      module: "rbac",
      targetType: "User",
      targetId: account.id,
      targetLabel: account.name + " (" + account.email + ")",
      summary: "Promoted " + account.name + " to Admin",
      changes: [
        { field: "role", from: "Employee", to: "Admin" },
        { field: "permissions", from: [], to: account.permissions },
      ],
    })
    return User.findById(id).populate("department designation")
  })
  const modules = updated.permissions.length ? updated.permissions.join(", ") : "None"
  await sendEmail({
    to: updated.email,
    subject: "EMS • Promoted to Admin",
    text:
      "Hi " +
      updated.name +
      ",\n\nYour account has been promoted to Admin with access to: " +
      modules +
      ".\nYour previous Employee session has been signed out. Sign in to the Admin Console at " +
      appUrlForRole("Admin") +
      "/login.",
  })
  return updated
}
export const updateAdminPermissionsService = async (body, superAdmin, id) => {
  const updated = await transaction(async () => {
    check(body.permissions !== undefined, "permissions is required")
    const account = found(await User.findById(id))
    check(account.role === "Admin", "Promote employee to admin first")
    check(!account.isSuperAdmin, "Super admin always has full access", 403)
    const prevPermissions = [...(account.permissions || [])]
    account.permissions = parsePermissions(body.permissions)
    await account.save()
    await Notification.create({
      employee: account.id,
      category: "role",
      message: "Your admin permissions were updated",
    })
    await recordAudit({
      actor: superAdmin,
      action: "admin.permissions",
      module: "rbac",
      targetType: "User",
      targetId: account.id,
      targetLabel: account.name + " (" + account.email + ")",
      summary: "Updated permissions for " + account.name,
      changes: [{ field: "permissions", from: prevPermissions, to: account.permissions }],
    })
    return User.findById(id).populate("department designation")
  })
  const modules = updated.permissions.length ? updated.permissions.join(", ") : "None"
  await sendEmail({
    to: updated.email,
    subject: "EMS • Admin permissions updated",
    text:
      "Hi " +
      updated.name +
      ",\n\nYour Admin Console permissions were updated. Current modules: " +
      modules +
      ". Changes apply immediately.",
  })
  return updated
}
export const demoteAdminService = async (body, superAdmin, id) => {
  const updated = await transaction(async () => {
    const account = found(await User.findById(id))
    check(account.role === "Admin", "User is not an admin", 409)
    check(!account.isSuperAdmin, "Cannot demote a super admin", 403)
    check(
      account.employeeId && account.department && account.designation && account.joiningDate,
      "This admin account has no employee record to restore",
    )
    const prevPermissions = [...(account.permissions || [])]
    account.role = "Employee"
    account.isSuperAdmin = false
    account.permissions = []
    account.session = null
    await account.save()
    await Notification.create({
      employee: account.id,
      category: "role",
      message: "Your admin access has been revoked",
    })
    await recordHistory({
      employee: account._id,
      type: "Demotion",
      fromValue: "Admin",
      toValue: "Employee",
      reason: "Admin access revoked",
      actor: superAdmin,
    })
    await recordAudit({
      actor: superAdmin,
      action: "admin.demote",
      module: "rbac",
      targetType: "User",
      targetId: account.id,
      targetLabel: account.name + " (" + account.email + ")",
      summary: "Revoked admin access for " + account.name,
      changes: [
        { field: "role", from: "Admin", to: "Employee" },
        { field: "permissions", from: prevPermissions, to: [] },
      ],
    })
    return User.findById(id).populate("department designation")
  })
  await sendEmail({
    to: updated.email,
    subject: "EMS • Admin access revoked",
    text:
      "Hi " +
      updated.name +
      ",\n\nYour Admin Console access has been revoked and your account has been restored to Employee. Sign in to the Employee Portal at " +
      appUrlForRole("Employee") +
      "/login.",
  })
  return updated
}
export const employeeById = async (id, active = true) =>
  found(await User.findOne({ _id: id, role: "Employee", ...(active ? { active: true } : {}) }))
export const employeeRecordById = async (id, active = true) =>
  found(
    await User.findOne({
      _id: id,
      $or: [{ role: "Employee" }, { employeeId: { $exists: true, $ne: null } }],
      ...(active ? { active: true } : {}),
    }),
  )
export const office = () =>
  Settings.findByIdAndUpdate(
    "office",
    { $setOnInsert: { _id: "office" } },
    { upsert: true, returnDocument: "after" },
  )
const personal = "phone gender birthDate address city state pin"
const fields =
  personal + " name email joiningDate department designation employmentType basicSalary"
const applyEmergencyContact = (target, body) => {
  const hasAny = [
    "emergencyContactName",
    "emergencyContactRelation",
    "emergencyContactPhone",
  ].some((k) => Object.hasOwn(body, k))
  if (!hasAny) return false
  const prev = target.emergencyContact?.toObject?.() || target.emergencyContact || {}
  const name = Object.hasOwn(body, "emergencyContactName")
    ? String(body.emergencyContactName || "").trim()
    : prev.name || ""
  const relation = Object.hasOwn(body, "emergencyContactRelation")
    ? String(body.emergencyContactRelation || "").trim()
    : prev.relation || ""
  const phone = Object.hasOwn(body, "emergencyContactPhone")
    ? String(body.emergencyContactPhone || "").trim()
    : prev.phone || ""
  if (phone) check(/^[6-9]\d{9}$/.test(phone), "Enter a valid 10-digit emergency contact phone")
  check(name.length <= 200 && relation.length <= 80, "Emergency contact text is too long")
  if (!name && !relation && !phone) target.emergencyContact = undefined
  else
    target.emergencyContact = {
      name: name || undefined,
      relation: relation || undefined,
      phone: phone || undefined,
    }
  return true
}
const validate = (user) => {
  check(
    !user.birthDate ||
      (user.birthDate < today() && (!user.joiningDate || user.birthDate < user.joiningDate)),
    "Check birth and joining dates",
  )
}
async function assignments(user) {
  validate(user)
  found(await Department.findByIdAndUpdate(user.department, { $inc: { revision: 1 } }))
  found(await Designation.findByIdAndUpdate(user.designation, { $inc: { revision: 1 } }))
}
const cleanOptional = (data) => {
  for (const key of ["phone", "birthDate", "gender", "address", "city", "state", "pin"]) {
    if (data[key] === "") data[key] = undefined
  }
  return data
}
export const createEmployeeService = async (body, admin) => {
  check(typeof body.basicSalary !== "boolean", "Invalid basicSalary")
  const user = await transaction(async () => {
    const counter = await Settings.findByIdAndUpdate(
      "office",
      { $inc: { sequence: 1 } },
      { upsert: true, returnDocument: "after" },
    )
    const employee = new User({
      ...cleanOptional(pick(body, fields)),
      employeeId: "EMP" + String(counter.sequence).padStart(3, "0"),
    })
    applyEmergencyContact(employee, body)
    await assignments(employee)
    await employee.save()
    await LeaveBalance.create({ employee: employee.id })
    await ensureOnboardingItems(employee._id)
    const [dept, desig] = await Promise.all([
      Department.findById(employee.department).select("name").lean(),
      Designation.findById(employee.designation).select("name").lean(),
    ])
    await recordHistory({
      employee: employee._id,
      type: "Joined",
      effectiveDate: employee.joiningDate,
      toValue: (dept?.name || "—") + " · " + (desig?.name || "—"),
      toAmount: employee.basicSalary,
      reason: "Initial appointment (" + employee.employmentType + ")",
      actor: admin,
    })
    await recordAudit({
      actor: admin,
      action: "employee.create",
      module: "employees",
      targetType: "User",
      targetId: employee.id,
      targetLabel: employee.name + " (" + employee.employeeId + ")",
      summary: "Created employee " + employee.name + " (" + employee.employeeId + ")",
      changes: [
        { field: "department", from: null, to: dept?.name || null },
        { field: "designation", from: null, to: desig?.name || null },
        { field: "basicSalary", from: null, to: employee.basicSalary },
        { field: "employmentType", from: null, to: employee.employmentType },
      ],
    })
    return employee
  })
  let inviteSent = true
  await sendCode(user).catch(() => {
    inviteSent = false
  })
  return inviteSent
    ? user
    : { ...user.toObject(), inviteSent: false, warning: "Employee saved. Mail failed — resend activation code after fixing SMTP." }
}
export const resendInviteService = async (body, admin, id) => {
  const user = await employeeById(id, true)
  check(!user.verified, "Employee account is already verified", 409)
  await sendCode(user)
  await recordAudit({
    actor: admin,
    action: "employee.invite",
    module: "employees",
    targetType: "User",
    targetId: user.id,
    targetLabel: user.name + " (" + user.employeeId + ")",
    summary: "Resent activation code to " + user.name,
  })
  return { sent: true }
}
export const updateEmployeeService = async (body, admin, id) => {
  check(body.basicSalary === undefined || typeof body.basicSalary !== "boolean", "Invalid basicSalary")
  let needInvite = false,
    previousEmail = "",
    emailChanged = false,
    deactivated = false,
    reactivatedVerified = false,
    prevSalary = 0,
    prevDept = "",
    prevDesig = "",
    prevType = ""
  const user = await transaction(async () => {
    const employee = await employeeById(id, false)
    previousEmail = employee.email
    const wasActive = employee.active
    const prevName = employee.name
    prevSalary = employee.basicSalary
    prevDept = String(employee.department || "")
    prevDesig = String(employee.designation || "")
    prevType = employee.employmentType
    employee.set(cleanOptional(pick(body, fields + " active")))
    const ecChanged = applyEmergencyContact(employee, body)
    await assignments(employee)
    emailChanged = previousEmail !== employee.email
    const reactivated = !wasActive && employee.active
    deactivated = wasActive && !employee.active
    if (emailChanged) {
      employee.verified = false
      employee.password = null
    }
    if (!employee.active || emailChanged) {
      employee.session = null
      await OTP.deleteMany({ employee: id })
    }
    if (employee.active && !employee.verified && (emailChanged || reactivated)) needInvite = true
    if (reactivated && employee.verified && !emailChanged) reactivatedVerified = true
    await employee.save()
    const deptIds = [prevDept, String(employee.department || "")].filter(Boolean)
    const desigIds = [prevDesig, String(employee.designation || "")].filter(Boolean)
    const [deptDocs, desigDocs] = await Promise.all([
      deptIds.length ? Department.find({ _id: { $in: deptIds } }).select("name").lean() : [],
      desigIds.length ? Designation.find({ _id: { $in: desigIds } }).select("name").lean() : [],
    ])
    const deptName = (oid) => deptDocs.find((d) => String(d._id) === oid)?.name || oid
    const desigName = (oid) => desigDocs.find((d) => String(d._id) === oid)?.name || oid
    const auditChanges = []
    if (prevName !== employee.name) auditChanges.push({ field: "name", from: prevName, to: employee.name })
    if (emailChanged) auditChanges.push({ field: "email", from: previousEmail, to: employee.email })
    if (prevDept !== String(employee.department || "")) {
      auditChanges.push({ field: "department", from: deptName(prevDept), to: deptName(String(employee.department || "")) })
      await recordHistory({
        employee: employee._id,
        type: "Department Transfer",
        fromValue: deptName(prevDept),
        toValue: deptName(String(employee.department || "")),
        reason: String(body.changeReason || "Department updated").trim(),
        actor: admin,
      })
    }
    if (prevDesig !== String(employee.designation || "")) {
      auditChanges.push({ field: "designation", from: desigName(prevDesig), to: desigName(String(employee.designation || "")) })
      await recordHistory({
        employee: employee._id,
        type: "Designation Change",
        fromValue: desigName(prevDesig),
        toValue: desigName(String(employee.designation || "")),
        reason: String(body.changeReason || "Designation updated").trim(),
        actor: admin,
      })
    }
    if (prevType !== employee.employmentType) {
      auditChanges.push({ field: "employmentType", from: prevType, to: employee.employmentType })
      await recordHistory({
        employee: employee._id,
        type: "Employment Type Change",
        fromValue: prevType,
        toValue: employee.employmentType,
        reason: String(body.changeReason || "Employment type updated").trim(),
        actor: admin,
      })
    }
    if (prevSalary !== employee.basicSalary) {
      auditChanges.push({ field: "basicSalary", from: prevSalary, to: employee.basicSalary })
      await recordHistory({
        employee: employee._id,
        type: "Salary Revision",
        fromValue: inrText(prevSalary),
        toValue: inrText(employee.basicSalary),
        fromAmount: prevSalary,
        toAmount: employee.basicSalary,
        reason: String(body.changeReason || "Basic salary updated").trim(),
        actor: admin,
      })
    }
    if (deactivated || reactivated) {
      auditChanges.push({ field: "active", from: wasActive, to: employee.active })
      await recordHistory({
        employee: employee._id,
        type: "Status Change",
        fromValue: wasActive ? "Active" : "Inactive",
        toValue: employee.active ? "Active" : "Inactive",
        reason: deactivated ? "Account deactivated" : "Account reactivated",
        actor: admin,
      })
    }
    if (ecChanged) auditChanges.push({ field: "emergencyContact", from: null, to: "updated" })
    if (auditChanges.length || !Object.keys(body).length) {
      const action = deactivated
        ? "employee.deactivate"
        : reactivated
          ? "employee.activate"
          : "employee.update"
      await recordAudit({
        actor: admin,
        action,
        module: "employees",
        targetType: "User",
        targetId: employee.id,
        targetLabel: employee.name + " (" + employee.employeeId + ")",
        summary: deactivated
          ? "Deactivated " + employee.name
          : reactivated
            ? "Reactivated " + employee.name
            : "Updated employee " + employee.name,
        changes: auditChanges,
      })
    }
    return User.findById(id)
  })
  if (emailChanged && previousEmail)
    await sendEmail({
      to: previousEmail,
      subject: "EMS • Account email changed",
      text:
        "Hi " +
        user.name +
        ",\n\nThe email address for your EMS account was changed to " +
        user.email +
        " by an administrator. If this was unexpected, contact your administrator immediately.",
    })
  if (deactivated)
    await sendEmail({
      to: user.email,
      subject: "EMS • Account deactivated",
      text:
        "Hi " +
        user.name +
        ",\n\nYour EMS account has been deactivated and active sessions were signed out. Contact your administrator if you need assistance.",
    })
  if (reactivatedVerified)
    await sendEmail({
      to: user.email,
      subject: "EMS • Account reactivated",
      text:
        "Hi " +
        user.name +
        ",\n\nYour EMS account has been reactivated. You can sign in again at " +
        appUrlForRole(user.role) +
        "/login.",
    })
  if (user.active && !deactivated && !emailChanged && !reactivatedVerified) {
    const changes = []
    if (user.basicSalary !== prevSalary)
      changes.push("Basic salary: " + inrText(prevSalary) + " -> " + inrText(user.basicSalary))
    if (String(user.department || "") !== prevDept) {
      const d = await Department.findById(user.department).select("name").lean()
      changes.push("Department: " + (d?.name || "Updated"))
    }
    if (String(user.designation || "") !== prevDesig) {
      const g = await Designation.findById(user.designation).select("name").lean()
      changes.push("Designation: " + (g?.name || "Updated"))
    }
    if (user.employmentType !== prevType)
      changes.push("Employment type: " + prevType + " -> " + user.employmentType)
    if (changes.length && user.email)
      await sendEmail({
        to: user.email,
        subject: "EMS • Employment details updated",
        text:
          "Hi " +
          user.name +
          ",\n\nYour employment details were updated by an administrator:\n" +
          changes.join("\n"),
      })
  }
  if (needInvite) {
    let inviteSent = true
    await sendCode(user).catch(() => {
      inviteSent = false
    })
    if (!inviteSent)
      return { ...user.toObject(), inviteSent: false, warning: "Employee saved. Mail failed — resend activation code after fixing SMTP." }
  }
  return user
}
export const profileService = async (body, user) => {
  user.set(cleanOptional(pick(body, personal)))
  applyEmergencyContact(user, body)
  validate(user)
  return user.save()
}
export const photoService = async (body, user, id, file) => {
  const account = id ? await employeeById(id, false) : user
  const bytes = file?.buffer
  check(
    bytes &&
      ((file.mimetype === "image/jpeg" && bytes.toString("hex", 0, 3) === "ffd8ff") ||
        (file.mimetype === "image/png" && bytes.toString("hex", 0, 8) === "89504e470d0a1a0a")),
    "Choose a JPEG or PNG up to 2 MB",
  )
  check(process.env.IMAGEKIT_PRIVATE_KEY, "Configure ImageKit before uploading", 503)
  const fileName = account.id + (file.mimetype === "image/png" ? ".png" : ".jpg")
  const form = new FormData()
  form.append("file", new Blob([bytes], { type: file.mimetype }), fileName)
  form.append("fileName", fileName)
  form.append("folder", "/ems")
  form.append("useUniqueFileName", "false")
  form.append("transformation", JSON.stringify({ pre: "w-400,h-400" }))
  let response
  try {
    response = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: "Basic " + Buffer.from(process.env.IMAGEKIT_PRIVATE_KEY + ":").toString("base64"),
      },
      body: form,
    })
  } catch {
    check(false, "Photo upload timed out or failed", 502)
  }
  const result = await response.json().catch(() => null)
  check(response.ok && result?.url, "Photo upload failed", 502)
  let url
  try {
    url = new URL(result.url)
  } catch {
    check(false, "Photo upload failed", 502)
  }
  check(
    url.protocol === "https:" && (url.hostname === "ik.imagekit.io" || url.hostname.endsWith(".imagekit.io")),
    "Photo upload failed",
    502,
  )
  url.searchParams.set("v", String(Date.now()))
  account.image = url.toString()
  return account.save()
}
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
export const directoryService = (Model, key) => ({
  list: () => Model.find().sort("name"),
  create: async ({ name }) => {
    const trimmed = String(name || "").trim()
    check(
      !(await Model.exists({ name: new RegExp("^" + escapeRegex(trimmed) + "$", "i") })),
      "Record already exists",
      409,
    )
    return Model.create({ name: trimmed })
  },
  update: async ({ name }, user, id) => {
    const trimmed = String(name || "").trim()
    check(
      !(await Model.exists({
        _id: { $ne: id },
        name: new RegExp("^" + escapeRegex(trimmed) + "$", "i"),
      })),
      "Record already exists",
      409,
    )
    return found(
      await Model.findByIdAndUpdate(
        id,
        { name: trimmed },
        { runValidators: true, returnDocument: "after" },
      ),
    )
  },
  remove: (body, user, id) =>
    transaction(async () => {
      check(!(await User.exists({ [key]: id })), "Assigned to an employee", 409)
      found(await Model.findByIdAndDelete(id))
    }),
})
