export const DOCUMENT_CATEGORIES = [
  "ID Proof",
  "Address Proof",
  "Offer Letter",
  "Contract",
  "Education",
  "Tax / Bank",
  "Medical",
  "Other",
]
export const REGULARIZATION_TYPES = [
  "Missing Check-In",
  "Missing Check-Out",
  "Missing Both",
  "Status Correction",
]
export const formatBytes = (bytes) => {
  const n = Number(bytes || 0)
  if (n < 1024) return n + " B"
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB"
  return (n / (1024 * 1024)).toFixed(2) + " MB"
}
export const serviceDuration = (joiningDate, today) => {
  if (!joiningDate || !today || joiningDate > today) return "Not joined yet"
  const start = new Date(joiningDate + "T00:00:00Z")
  const end = new Date(today + "T00:00:00Z")
  let years = end.getUTCFullYear() - start.getUTCFullYear()
  let months = end.getUTCMonth() - start.getUTCMonth()
  let days = end.getUTCDate() - start.getUTCDate()
  if (days < 0) {
    months -= 1
    const prevMonthEnd = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 0)).getUTCDate()
    days += prevMonthEnd
  }
  if (months < 0) {
    years -= 1
    months += 12
  }
  const parts = []
  if (years > 0) parts.push(years + (years === 1 ? " yr" : " yrs"))
  if (months > 0) parts.push(months + (months === 1 ? " mo" : " mos"))
  if (!parts.length) parts.push(days + (days === 1 ? " day" : " days"))
  return parts.join(" ")
}
export const expiryInfo = (expiryDate, today) => {
  if (!expiryDate || !today) return { label: "—", tone: "none" }
  const diff = Math.round((Date.parse(expiryDate) - Date.parse(today)) / 86400000)
  if (diff < 0) return { label: "Expired (" + Math.abs(diff) + "d ago)", tone: "expired" }
  if (diff === 0) return { label: "Expires today", tone: "expiring" }
  if (diff <= 30) return { label: "Expires in " + diff + "d", tone: "expiring" }
  return { label: "Valid", tone: "valid" }
}
