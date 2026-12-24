import { apiRequest, resource } from "./apiClient"
export const employees = resource("/employees")
export const updateProfile = (data) => apiRequest("/profile", "PATCH", data)
export const uploadPhoto = (id, data) =>
  apiRequest((id ? "/employees/" + id : "/profile") + "/photo", "POST", data)
