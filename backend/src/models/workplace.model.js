import { model, employee, text, date, choice } from "./fields.js"

export const StaffRequest = model("StaffRequest", {
  employee,
  kind: choice("Work from home", "Early checkout", "Equipment", "Profile correction"),
  date,
  reason: text,
  status: choice("Pending", "Approved", "Rejected", "Cancelled"),
  response: String,
  reviewer: String,
  openKey: { type: String, unique: true, sparse: true },
})

export const Asset = model("Asset", {
  employee,
  tag: text,
  name: text,
  activeTag: { type: String, unique: true, sparse: true },
  returnedAt: Date,
})

StaffRequest.schema.index({ employee: 1, createdAt: -1 })
Asset.schema.index({ employee: 1, createdAt: -1 })
