import {
  EmployeeDocument,
  DocumentFile,
  Notification,
  User,
  documentCategories,
} from "../models/index.js"
import { transaction } from "../config/db.js"
import { check, found } from "../utils/check.js"
import { validDate, today } from "../utils/date.js"
import { hasPermission } from "../middleware/auth.middleware.js"
import { employeeRecordById } from "./employee.service.js"
import { recordAudit } from "./audit.service.js"
const MAX_SIZE = 5 * 1024 * 1024
const detectMime = (bytes, declared) => {
  if (!bytes || bytes.length < 8) return ""
  if (declared === "application/pdf" && bytes.subarray(0, 5).toString("ascii") === "%PDF-")
    return "application/pdf"
  if (declared === "image/jpeg" && bytes.subarray(0, 3).toString("hex") === "ffd8ff")
    return "image/jpeg"
  if (declared === "image/png" && bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a")
    return "image/png"
  return ""
}
const canManageDocs = (user) => user.role === "Admin" && hasPermission(user, "employees")
const sanitizeFileName = (name) =>
  String(name || "document")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120) || "document"
export const listDocumentsService = async (query, user) => {
  const admin = canManageDocs(user)
  if (user.role === "Admin" && !admin) check(false, "Permission denied", 403)
  const filter = admin ? {} : { employee: user.id }
  if (admin && query?.employee) {
    check(/^[a-f\d]{24}$/i.test(query.employee), "Invalid employee ID")
    filter.employee = query.employee
  }
  const docs = await EmployeeDocument.find(filter)
    .populate("employee", "name employeeId department image")
    .populate("verifiedBy", "name")
    .sort({ createdAt: -1 })
    .lean()
  const now = today()
  const soon = new Date(Date.parse(now) + 30 * 86400000).toISOString().slice(0, 10)
  return docs.map((d) => ({
    ...d,
    expiryState: !d.expiryDate
      ? "none"
      : d.expiryDate < now
        ? "expired"
        : d.expiryDate <= soon
          ? "expiring"
          : "valid",
  }))
}
export const uploadDocumentService = async (body, user, id, file) => {
  const admin = canManageDocs(user)
  if (user.role === "Admin" && !admin) check(false, "Permission denied", 403)
  const targetId = admin && body.employee ? String(body.employee) : String(user.id)
  check(/^[a-f\d]{24}$/i.test(targetId), "Invalid employee")
  const emp = admin ? await employeeRecordById(targetId, false) : user
  const title = String(body.title || "").trim()
  const category = String(body.category || "").trim()
  const expiryDate = String(body.expiryDate || "").trim()
  check(title.length >= 2 && title.length <= 200, "Enter a document title")
  check(documentCategories.includes(category), "Select a valid document category")
  if (expiryDate) check(validDate(expiryDate), "Provide a valid expiry date (YYYY-MM-DD)")
  const bytes = file?.buffer
  check(bytes && bytes.length > 0 && bytes.length <= MAX_SIZE, "Upload a PDF, JPEG or PNG up to 5 MB")
  const mimeType = detectMime(bytes, file?.mimetype)
  check(mimeType, "Only genuine PDF, JPEG or PNG files up to 5 MB are allowed")
  const fileName = sanitizeFileName(file.originalname)
  const doc = await transaction(async () => {
    const created = await EmployeeDocument.create({
      employee: emp._id || emp.id,
      title,
      category,
      fileName,
      mimeType,
      size: bytes.length,
      expiryDate: expiryDate || undefined,
      status: admin ? "Verified" : "Pending",
      uploadedBy: user.id,
      verifiedBy: admin ? user.id : undefined,
      verifiedAt: admin ? new Date() : undefined,
    })
    await DocumentFile.create({ document: created._id, content: bytes })
    if (!admin) {
      const admins = await User.find({
        role: "Admin",
        active: true,
        $or: [{ isSuperAdmin: true }, { permissions: "employees" }],
      })
        .select("_id")
        .lean()
      if (admins.length)
        await Notification.insertMany(
          admins.map((a) => ({
            employee: a._id,
            category: "document",
            message: ("Document uploaded • " + emp.name + " (" + category + ")").slice(0, 500),
          })),
        )
    }
    await recordAudit({
      actor: user,
      action: "document.upload",
      module: "documents",
      targetType: "EmployeeDocument",
      targetId: created.id,
      targetLabel: emp.name + " · " + title,
      summary: "Uploaded " + category + " document \"" + title + "\" for " + emp.name,
      changes: [
        { field: "category", from: null, to: category },
        { field: "status", from: null, to: created.status },
      ],
    })
    return created
  })
  return EmployeeDocument.findById(doc._id)
    .populate("employee", "name employeeId department image")
    .populate("verifiedBy", "name")
    .lean()
}
export const getDocumentFileService = async (body, user, id) => {
  const admin = canManageDocs(user)
  if (user.role === "Admin" && !admin) check(false, "Permission denied", 403)
  const doc = found(await EmployeeDocument.findById(id).lean())
  if (!admin) check(String(doc.employee) === String(user.id), "Record unavailable", 404)
  const file = found(await DocumentFile.findOne({ document: id }).lean())
  return {
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    size: doc.size,
    contentBase64: file.content.toString("base64"),
  }
}
export const verifyDocumentService = async (body, admin, id) => {
  const status = String(body.status || "").trim()
  const note = String(body.verificationNote || "").trim()
  check(["Verified", "Rejected", "Pending"].includes(status), "Invalid verification status")
  if (status === "Rejected") check(note.length >= 2, "Provide a reason for rejecting this document")
  const updated = await transaction(async () => {
    const existing = found(await EmployeeDocument.findById(id))
    const prevStatus = existing.status
    const emp = await employeeRecordById(existing.employee, false)
    existing.status = status
    existing.verificationNote = note || undefined
    existing.verifiedBy = status === "Pending" ? undefined : admin.id
    existing.verifiedAt = status === "Pending" ? undefined : new Date()
    await existing.save()
    await Notification.create({
      employee: existing.employee,
      category: "document",
      message: (
        "Document " +
        status.toLowerCase() +
        " • " +
        existing.title +
        (note ? " — " + note : "")
      ).slice(0, 500),
    })
    await recordAudit({
      actor: admin,
      action: status === "Verified" ? "document.verify" : "document.reject",
      module: "documents",
      targetType: "EmployeeDocument",
      targetId: existing.id,
      targetLabel: emp.name + " · " + existing.title,
      summary:
        status + " document \"" + existing.title + "\" for " + emp.name,
      changes: [
        { field: "status", from: prevStatus, to: status },
        ...(note ? [{ field: "note", from: null, to: note }] : []),
      ],
    })
    return EmployeeDocument.findById(id)
      .populate("employee", "name employeeId department image")
      .populate("verifiedBy", "name")
      .lean()
  })
  return updated
}
export const deleteDocumentService = async (body, user, id) => {
  const admin = canManageDocs(user)
  if (user.role === "Admin" && !admin) check(false, "Permission denied", 403)
  return transaction(async () => {
    const doc = found(await EmployeeDocument.findById(id))
    if (!admin) {
      check(String(doc.employee) === String(user.id), "Record unavailable", 404)
      check(doc.status !== "Verified", "Verified documents can only be removed by an administrator", 403)
    }
    const emp = await User.findById(doc.employee).select("name").lean()
    await DocumentFile.deleteOne({ document: id })
    await EmployeeDocument.deleteOne({ _id: id })
    await recordAudit({
      actor: user,
      action: "document.delete",
      module: "documents",
      targetType: "EmployeeDocument",
      targetId: doc.id,
      targetLabel: (emp?.name || "Employee") + " · " + doc.title,
      summary: "Deleted document \"" + doc.title + "\"",
      changes: [{ field: "title", from: doc.title, to: null }],
    })
    return { deleted: true }
  })
}
