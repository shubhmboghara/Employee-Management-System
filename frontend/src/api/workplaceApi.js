import { apiRequest, resource } from "./apiClient"
export const requests = resource("/requests")
export const assets = resource("/assets")
export async function downloadCard() {
  const data = atob(await apiRequest("/id-card"))
  const bytes = Uint8Array.from(data, char => char.charCodeAt(0))
  const link = document.createElement("a")
  link.href = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }))
  link.download = "employee-id.pdf"
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
