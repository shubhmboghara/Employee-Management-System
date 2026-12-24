import { User, Department, Designation, Settings, LeaveBalance, OTP } from "../models/index.js"
import { transaction } from "../config/db.js"
import { check, pick, found } from "../utils/check.js"
import { sendCode } from "./auth.service.js"
import { today } from "../utils/date.js"
export const getAllEmployeesService = () =>
  User.find({ role: "Employee" }).populate("department designation").sort({ createdAt: -1 }).lean()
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
export const createEmployeeService = async (body) => {
  const user = await transaction(async () => {
    const counter = await Settings.findByIdAndUpdate(
      "office",
      { $inc: { sequence: 1 } },
      { upsert: true, returnDocument: "after" },
    )
    const employee = new User({
      ...pick(body, fields),
      employeeId: "EMP" + String(counter.sequence).padStart(3, "0"),
    })
    await assignments(employee)
    await employee.save()
    await LeaveBalance.create({ employee: employee.id })
    return employee
  })
  await sendCode(user).catch(() =>
    check(false, "Employee saved. Check SMTP and request a new activation code.", 503),
  )
  return user
}
export const updateEmployeeService = async (body, admin, id) => {
  const user = await transaction(async () => {
    const employee = await employeeById(id, false)
    const previous = employee.email
    employee.set(pick(body, fields + " active"))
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
  if (!user.verified && user.active)
    await sendCode(user).catch(() =>
      check(false, "Employee saved. Check SMTP and request a new activation code.", 503),
    )
  return user
}
export const profileService = async (body, user) => {
  user.set(pick(body, personal))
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
  form.append("folder", "/grove")
  form.append("useUniqueFileName", "false")
  form.append("transformation", JSON.stringify({ pre: "w-400,h-400" }))
  const response = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(process.env.IMAGEKIT_PRIVATE_KEY + ":").toString("base64"),
    },
    body: form,
  })
  const result = await response.json().catch(() => null)
  check(response.ok && result?.url, "Photo upload failed", 502)
  account.image = result.url + "?v=" + Date.now()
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
