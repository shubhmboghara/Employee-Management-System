import { apiRequest } from "./apiClient"
const scoped = new Set(["login", "logout", "refresh-token"])
export const auth = (action, data) =>
  apiRequest("/auth/" + (scoped.has(action) ? "employee/" : "") + action, "POST", data)
