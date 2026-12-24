import { apiRequest, resource } from "./apiClient"
export const employees = resource("/employees")
export const getAdmins = () => apiRequest("/admins")
export const promoteEmployee = (id, permissions) =>
  apiRequest("/employees/" + id + "/promote", "PATCH", { permissions })
export const updateAdminPermissions = (id, permissions) =>
  apiRequest("/admins/" + id + "/permissions", "PATCH", { permissions })
export const demoteAdmin = (id) => apiRequest("/admins/" + id + "/demote", "PATCH", {})
export const resendInvite = (id) => apiRequest("/employees/" + id + "/invite", "POST", {})
export const updateProfile = (data) => apiRequest("/profile", "PATCH", data)
export const uploadPhoto = (id, data) =>
  apiRequest((id ? "/employees/" + id : "/profile") + "/photo", "POST", data)
