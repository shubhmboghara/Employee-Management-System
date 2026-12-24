import { resource, apiRequest } from "./apiClient"
export const notifications = resource("/notifications")
export const markAllRead = () => apiRequest("/notifications/read-all", "PATCH", {})
