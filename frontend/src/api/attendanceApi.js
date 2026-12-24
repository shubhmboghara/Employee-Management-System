import { apiRequest, resource } from "./apiClient"
export const punch = (action) => apiRequest("/attendance/" + action, "POST")
export const attendance = resource("/attendance")
