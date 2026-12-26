import { resource, apiRequest } from "./apiClient"
export const salaries = resource("/salary")
export const slipFilename = (row) =>
  (row.employeeId + "-" + row.month + (row.status === "Paid" ? "-paid" : "")).replace(
    /[^a-zA-Z0-9_-]/g,
    "",
  ) + ".pdf"
export async function fetchSlipUrl(row) {
  const base64 = await apiRequest("/salary/" + row._id + "/slip")
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return {
    url: URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })),
    filename: slipFilename(row),
  }
}
export async function downloadSlip(row, notify, preloaded = null) {
  let owned = false
  let asset = preloaded
  try {
    if (!asset?.url) {
      asset = await fetchSlipUrl(row)
      owned = true
    }
    const link = document.createElement("a")
    link.download = asset.filename || slipFilename(row)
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
