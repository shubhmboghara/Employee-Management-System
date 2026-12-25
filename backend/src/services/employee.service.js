import { User, Department, Designation, Settings, LeaveBalance, Notification, OTP } from "../models/index.js"
import { adminPermissions, defaultAdminPermissions } from "../models/fields.js"
import { transaction } from "../config/db.js"
import { check, pick, found } from "../utils/check.js"
import { sendCode } from "./auth.service.js"
import { today } from "../utils/date.js"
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
export const promoteEmployeeService = (body, superAdmin, id) =>
  transaction(async () => {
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
    return User.findById(id).populate("department designation")
  })
export const updateAdminPermissionsService = (body, superAdmin, id) =>
  transaction(async () => {
    check(body.permissions !== undefined, "permissions is required")
    const account = found(await User.findById(id))
    check(account.role === "Admin", "Promote employee to admin first")
    check(!account.isSuperAdmin, "Super admin always has full access", 403)
    account.permissions = parsePermissions(body.permissions)
    await account.save()
    await Notification.create({
      employee: account.id,
      category: "role",
      message: "Your admin permissions were updated",
    })
    return User.findById(id).populate("department designation")
  })
export const demoteAdminService = (body, superAdmin, id) =>
  transaction(async () => {
    const account = found(await User.findById(id))
    check(account.role === "Admin", "User is not an admin", 409)
    check(!account.isSuperAdmin, "Cannot demote a super admin", 403)
    check(
      account.employeeId && account.department && account.designation && account.joiningDate,
      "This admin account has no employee record to restore",
    )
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
    return User.findById(id).populate("department designation")
  })
export const employeeById = async (id, active = true) =>
  found(await User.findOne({ _id: id, role: "Employee", ...(active ? { active: true } : {}) }))
export const office = () =>
  Settings.findByIdAndUpdate(
    "office",
    { $setOnInsert: { _id: "office" } },
    { upsert: true, returnDocument: "after" },
  )
const personal = "phone gender birthDate address city state pin"
const fields =
  personal + " name email joiningDate department designation employmentType basicSalary"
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
export const createEmployeeService = async (body) => {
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
    await assignments(employee)
    await employee.save()
    await LeaveBalance.create({ employee: employee.id })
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
  return { sent: true }
}
export const updateEmployeeService = async (body, admin, id) => {
  const user = await transaction(async () => {
    const employee = await employeeById(id, false)
    const previous = employee.email
    employee.set(cleanOptional(pick(body, fields + " active")))
    await assignments(employee)
    if (previous !== employee.email) {
      employee.verified = false
      employee.password = null
    }
    if (!employee.active || !employee.verified) {
      employee.session = null
      await OTP.deleteMany({ employee: id })
    }
    await employee.save()
    return User.findById(id)
  })
  if (!user.verified && user.active) {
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
  const response = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: "Basic " + Buffer.from(process.env.IMAGEKIT_PRIVATE_KEY + ":").toString("base64"),
    },
    body: form,
  })
  const result = await response.json().catch(() => null)
  check(response.ok && result?.url, "Photo upload failed", 502)
  let url
  try {
    url = new URL(result.url)
  } catch {
    check(false, "Photo upload failed", 502)
  }
  check(url.protocol === "https:", "Photo upload failed", 502)
  url.searchParams.set("v", String(Date.now()))
  account.image = url.toString()
  return account.save()
}
export const directoryService = (Model, key) => ({
  list: () => Model.find().sort("name"),
  create: ({ name }) => Model.create({ name }),
  update: async ({ name }, user, id) =>
    found(
      await Model.findByIdAndUpdate(id, { name }, { runValidators: true, returnDocument: "after" }),
    ),
  remove: (body, user, id) =>
    transaction(async () => {
      check(!(await User.exists({ [key]: id })), "Assigned to an employee", 409)
      found(await Model.findByIdAndDelete(id))
    }),
})
