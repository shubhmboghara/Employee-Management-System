import { Event } from "../models/workflow.model.js"
import { Department, Designation } from "../models/index.js"

export const audit = (actor, employee, area, action, detail = "") =>
  Event.create({ actor: actor.id, employee, area, action, detail })

export async function staffChanges(actor, before, after) {
  for (const key of [
    "department",
    "designation",
    "employmentType",
    "active",
    "basicSalary",
    "joiningDate",
  ]) {
    let from = before[key],
      to = after[key]
    if (String(from) === String(to)) continue
    const Model = { department: Department, designation: Designation }[key]
    if (Model) {
      from = (await Model.findById(from))?.name || "—"
      to = (await Model.findById(to))?.name || "—"
    }
    const action = {
      department: "Department transfer",
      designation: "Designation change",
      basicSalary: "Salary revision",
      employmentType: "Employment type",
      active: to ? "Reactivated" : "Deactivated",
      joiningDate: "Joining date",
    }[key]
    await audit(
      actor,
      after.id,
      key === "basicSalary" ? "salary" : "career",
      action,
      from + " → " + to,
    )
  }
  const personal = [
    "name",
    "email",
    "phone",
    "address",
    "birthDate",
    "city",
    "state",
    "pin",
    "gender",
  ].filter((key) => before[key] !== after[key])
  if (personal.length)
    await audit(actor, after.id, "career", "Profile updated", personal.join(", "))
}
