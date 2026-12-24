import { resource } from "./apiClient"
export const holidays = resource("/holidays"),
  announcements = resource("/announcements")
