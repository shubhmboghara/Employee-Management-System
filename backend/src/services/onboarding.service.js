import { EmployeeDocument, OnboardingItem, User } from "../models/index.js"
import { check, found } from "../utils/check.js"
import { hasPermission } from "../middleware/auth.middleware.js"
import { employeeRecordById } from "./employee.service.js"
import { recordAudit } from "./audit.service.js"
const DEFAULT_ITEMS = [
  {
    key: "policy_ack",
    title: "Acknowledge company handbook & policies",
    description: "Review office hours, leave policy, and code of conduct.",
    owner: "Employee",
    required: true,
  },
  {
    key: "it_setup",
    title: "Workstation & account setup",
    description: "Provision company tools, email access, and workspace permissions.",
    owner: "Admin",
    required: true,
  },
  {
    key: "team_intro",
    title: "Team orientation & manager kickoff",
    description: "Complete first-week introduction and role expectations walkthrough.",
    owner: "Admin",
    required: true,
  },
]
export const ensureOnboardingItems = async (employeeId) => {
  const count = await OnboardingItem.countDocuments({ employee: employeeId })
  if (count === 0)
    await OnboardingItem.insertMany(DEFAULT_ITEMS.map((item) => ({ ...item, employee: employeeId })))
}
export const computeProfileCompletion = (u) => {
  const fields = [
    ["phone", "Phone number", Boolean(u.phone)],
    ["gender", "Gender", Boolean(u.gender)],
    ["birthDate", "Date of birth", Boolean(u.birthDate)],
    ["address", "Street address", Boolean(u.address)],
    ["city", "City", Boolean(u.city)],
    ["state", "State", Boolean(u.state)],
    ["pin", "PIN code", Boolean(u.pin)],
    ["emergencyName", "Emergency contact name", Boolean(u.emergencyContact?.name)],
    ["emergencyPhone", "Emergency contact phone", Boolean(u.emergencyContact?.phone)],
  ]
  const done = fields.filter((f) => f[2]).length
  return {
    percent: Math.round((done / fields.length) * 100),
    completed: done,
    total: fields.length,
    missing: fields.filter((f) => !f[2]).map((f) => f[1]),
  }
}
const REQUIRED_DOC_CATEGORIES = ["ID Proof", "Address Proof"]
const buildEmployeeOnboarding = (emp, docs, items) => {
  const profile = computeProfileCompletion(emp)
  const docStatus = REQUIRED_DOC_CATEGORIES.map((category) => {
    const matching = docs.filter((d) => d.category === category)
    const verified = matching.some((d) => d.status === "Verified")
    const submitted = matching.some((d) => d.status !== "Rejected")
    return {
      category,
      submitted,
      verified,
      status: verified ? "Verified" : submitted ? "Pending" : "Missing",
    }
  })
  const autoSteps = [
    {
      key: "account_activation",
      title: "Account activated",
      description: "Employee verified their email and set a password.",
      owner: "Employee",
      required: true,
      completed: Boolean(emp.verified),
      auto: true,
    },
    {
      key: "profile_complete",
      title: "Profile & emergency contact completed",
      description: profile.missing.length
        ? "Missing: " + profile.missing.slice(0, 3).join(", ") + (profile.missing.length > 3 ? "…" : "")
        : "All profile and emergency contact fields filled.",
      owner: "Employee",
      required: true,
      completed: profile.percent === 100,
      auto: true,
    },
    ...docStatus.map((d) => ({
      key: "doc_" + d.category.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
      title: "Submit " + d.category,
      description:
        d.status === "Verified"
          ? "Verified by HR"
          : d.status === "Pending"
            ? "Uploaded — awaiting HR verification"
            : "Required document not uploaded yet",
      owner: "Employee",
      required: true,
      completed: d.submitted,
      verified: d.verified,
      auto: true,
    })),
  ]
  const checklist = items.map((item) => ({
    _id: item._id,
    key: item.key,
    title: item.title,
    description: item.description,
    owner: item.owner,
    required: item.required,
    completed: item.completed,
    completedAt: item.completedAt,
    auto: false,
  }))
  const allRequired = [...autoSteps, ...checklist.filter((c) => c.required)]
  const requiredDone = allRequired.filter((s) => s.completed).length
  const progress = allRequired.length ? Math.round((requiredDone / allRequired.length) * 100) : 0
  const status =
    progress === 100 ? "Completed" : requiredDone > 0 ? "In Progress" : "Not Started"
  return {
    employee: {
      _id: emp._id,
      name: emp.name,
      employeeId: emp.employeeId,
      email: emp.email,
      image: emp.image,
      department: emp.department,
      designation: emp.designation,
      joiningDate: emp.joiningDate,
      active: emp.active,
      verified: emp.verified,
    },
    profile,
    documents: docStatus,
    autoSteps,
    checklist,
    requiredDone,
    requiredTotal: allRequired.length,
    progress,
    status,
  }
}
export const getOnboardingService = async (query, user) => {
  const admin = user.role === "Admin" && hasPermission(user, "employees")
  if (user.role === "Admin" && !admin) check(false, "Permission denied", 403)
  const filter = admin
    ? { role: "Employee", ...(query?.employee ? { _id: query.employee } : {}) }
    : { _id: user.id }
  if (admin && query?.employee) check(/^[a-f\d]{24}$/i.test(query.employee), "Invalid employee ID")
  const employees = await User.find(filter)
    .select(
      "name employeeId email image department designation joiningDate active verified phone gender birthDate address city state pin emergencyContact",
    )
    .populate("department designation")
    .sort({ joiningDate: -1, createdAt: -1 })
    .lean()
  const empIds = employees.map((e) => e._id)
  const [docs, existingItems] = await Promise.all([
    EmployeeDocument.find({ employee: { $in: empIds } })
      .select("employee category status expiryDate")
      .lean(),
    OnboardingItem.find({ employee: { $in: empIds } }).sort({ createdAt: 1 }).lean(),
  ])
  const missingEmployees = empIds.filter(
    (eid) => !existingItems.some((item) => String(item.employee) === String(eid)),
  )
  if (missingEmployees.length) {
    await OnboardingItem.insertMany(
      missingEmployees.flatMap((eid) => DEFAULT_ITEMS.map((item) => ({ ...item, employee: eid }))),
    )
  }
  const items = missingEmployees.length
    ? await OnboardingItem.find({ employee: { $in: empIds } }).sort({ createdAt: 1 }).lean()
    : existingItems
  const summaries = employees.map((emp) =>
    buildEmployeeOnboarding(
      emp,
      docs.filter((d) => String(d.employee) === String(emp._id)),
      items.filter((i) => String(i.employee) === String(emp._id)),
    ),
  )
  return admin && !query?.employee ? summaries : summaries[0] || null
}
export const addOnboardingItemService = async (body, admin, employeeId) => {
  const emp = await employeeRecordById(employeeId, false)
  await ensureOnboardingItems(emp._id)
  const title = String(body.title || "").trim()
  const description = String(body.description || "").trim()
  const owner = String(body.owner || "Admin").trim()
  const required = body.required !== false && body.required !== "false"
  check(title.length >= 2 && title.length <= 200, "Enter a checklist item title")
  check(["Admin", "Employee"].includes(owner), "Invalid owner")
  const item = await OnboardingItem.create({
    employee: emp._id,
    title,
    description: description || undefined,
    owner,
    required,
    completed: false,
  })
  await recordAudit({
    actor: admin,
    action: "onboarding.add",
    module: "onboarding",
    targetType: "OnboardingItem",
    targetId: item.id,
    targetLabel: emp.name + " · " + title,
    summary: "Added onboarding task \"" + title + "\" for " + emp.name,
  })
  return item
}
export const toggleOnboardingItemService = async (body, user, id) => {
  const admin = user.role === "Admin" && hasPermission(user, "employees")
  if (user.role === "Admin" && !admin) check(false, "Permission denied", 403)
  const item = found(await OnboardingItem.findById(id))
  if (!admin) {
    check(String(item.employee) === String(user.id), "Record unavailable", 404)
    check(item.owner === "Employee", "Only HR can complete this step", 403)
  }
  const next = body.completed === undefined ? !item.completed : Boolean(body.completed && body.completed !== "false")
  const prev = item.completed
  item.completed = next
  item.completedAt = next ? new Date() : undefined
  item.completedBy = next ? user.id : undefined
  await item.save()
  if (admin) {
    const emp = await User.findById(item.employee).select("name").lean()
    await recordAudit({
      actor: user,
      action: "onboarding.update",
      module: "onboarding",
      targetType: "OnboardingItem",
      targetId: item.id,
      targetLabel: (emp?.name || "Employee") + " · " + item.title,
      summary: (next ? "Completed" : "Reopened") + " onboarding task \"" + item.title + "\"",
      changes: [{ field: "completed", from: prev, to: next }],
    })
  }
  return item
}
export const deleteOnboardingItemService = async (body, admin, id) => {
  const item = found(await OnboardingItem.findByIdAndDelete(id))
  const emp = await User.findById(item.employee).select("name").lean()
  await recordAudit({
    actor: admin,
    action: "onboarding.delete",
    module: "onboarding",
    targetType: "OnboardingItem",
    targetId: item.id,
    targetLabel: (emp?.name || "Employee") + " · " + item.title,
    summary: "Removed onboarding task \"" + item.title + "\"",
  })
  return { deleted: true }
}
