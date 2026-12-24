import { resource } from "./apiClient"
export const departments = resource("/departments"),
  designations = resource("/designations")
