import { apiRequest, resource } from "./apiClient"
export const requests = resource("/requests")
export const assets = resource("/assets")
export const assignments = resource("/assignments")
export const saveCompany = data => apiRequest("/company", "PATCH", data)
