import { model, employee, ref, text, choice } from "./fields.js"
export const documentCategories = [
  "ID Proof",
  "Address Proof",
  "Offer Letter",
  "Contract",
  "Education",
  "Tax / Bank",
  "Medical",
  "Other",
]
export const EmployeeDocument = model("EmployeeDocument", {
  employee,
  title: text,
  category: choice(...documentCategories),
  fileName: text,
  mimeType: choice("application/pdf", "image/jpeg", "image/png"),
  size: { type: Number, min: 1, max: 5242880, required: true },
  expiryDate: { type: String, trim: true, match: /^\d{4}-\d\d-\d\d$/ },
  status: choice("Pending", "Verified", "Rejected"),
  verificationNote: { type: String, trim: true, maxLength: 500 },
  uploadedBy: { ...ref("User"), required: false },
  verifiedBy: { ...ref("User"), required: false },
  verifiedAt: Date,
})
export const DocumentFile = model("DocumentFile", {
  document: { ...ref("EmployeeDocument"), unique: true },
  content: { type: Buffer, required: true },
})
