import { apiRequest } from "./apiClient"
export const getReports = () => apiRequest("/reports")
export const updateSettings = (data) => apiRequest("/settings", "PATCH", data)
