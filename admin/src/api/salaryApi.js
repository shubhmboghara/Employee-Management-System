import { resource, apiRequest } from "./apiClient"
export const salaries = resource("/salary")
export async function downloadSlip(row, notify) {
  try {
    const base64 = await apiRequest("/salary/" + row._id + "/slip")
    const link = document.createElement("a")
    link.download = row.employeeId + "-" + row.month + ".pdf"
    link.href = "data:application/pdf;base64," + base64
    link.click()
  } catch (e) {
    notify(e.message)
  }
}
