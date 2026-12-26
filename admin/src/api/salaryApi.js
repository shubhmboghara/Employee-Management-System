import { resource, apiRequest } from "./apiClient"
export const salaries = resource("/salary")
export async function downloadSlip(row, notify) {
  try {
    const base64 = await apiRequest("/salary/" + row._id + "/slip")
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }))
    const link = document.createElement("a")
    link.download = (row.employeeId + "-" + row.month).replace(/[^a-zA-Z0-9_-]/g, "") + ".pdf"
    link.href = url
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (e) {
    notify(e.message)
  }
}
