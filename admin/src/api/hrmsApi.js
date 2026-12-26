import { apiRequest, resource } from "./apiClient"
export const regularizations = resource("/regularizations")
export const documents = resource("/documents")
export const getDocuments = (employeeId) =>
  apiRequest("/documents" + (employeeId ? "?employee=" + encodeURIComponent(employeeId) : ""))
export const fetchDocumentAsset = async (doc) => {
  const res = await apiRequest("/documents/" + doc._id + "/file")
  const binary = atob(res.contentBase64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return {
    url: URL.createObjectURL(new Blob([bytes], { type: res.mimeType })),
    fileName: res.fileName || doc.fileName,
    mimeType: res.mimeType || doc.mimeType,
  }
}
export const downloadDocument = async (doc, notify, preloaded = null) => {
  let owned = false
  let asset = preloaded
  try {
    if (!asset?.url) {
      asset = await fetchDocumentAsset(doc)
      owned = true
    }
    const link = document.createElement("a")
    link.download = asset.fileName || doc.fileName
    link.href = asset.url
    document.body.appendChild(link)
    link.click()
    link.remove()
    if (owned) setTimeout(() => URL.revokeObjectURL(asset.url), 1000)
    notify?.("Downloaded " + link.download)
  } catch (e) {
    notify?.(e.message)
  }
}
export const getOnboarding = (employeeId) =>
  apiRequest("/onboarding" + (employeeId ? "?employee=" + encodeURIComponent(employeeId) : ""))
export const addOnboardingItem = (employeeId, data) =>
  apiRequest("/onboarding/" + employeeId + "/items", "POST", data)
export const toggleOnboardingItem = (itemId, completed) =>
  apiRequest("/onboarding/items/" + itemId, "PATCH", { completed })
export const deleteOnboardingItem = (itemId) =>
  apiRequest("/onboarding/items/" + itemId, "DELETE")
export const getEmployeeHistory = (employeeId, type) =>
  apiRequest(
    "/employees/" +
      employeeId +
      "/history" +
      (type ? "?type=" + encodeURIComponent(type) : ""),
  )
export const getSalaryRevisions = () => apiRequest("/salary-revisions")
export const createSalaryRevision = (employeeId, data) =>
  apiRequest("/employees/" + employeeId + "/salary-revisions", "POST", data)
export const getBalanceHistory = (employeeId) =>
  apiRequest("/balance-history" + (employeeId ? "?employee=" + encodeURIComponent(employeeId) : ""))
export const decideLeaveCancel = (leaveId, data) =>
  apiRequest("/leaves/" + leaveId + "/cancel-decision", "PATCH", data)
export const getAuditLogs = (params = {}) => {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== "" && v !== undefined && v !== null),
  ).toString()
  return apiRequest("/audit-logs" + (qs ? "?" + qs : ""))
}
