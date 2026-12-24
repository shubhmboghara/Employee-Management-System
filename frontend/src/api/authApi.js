import { apiRequest } from "./apiClient"
export const auth = (action, data) => apiRequest("/auth/" + action, "POST", data)
