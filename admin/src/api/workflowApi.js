import { apiRequest, resource } from "./apiClient"

export const documents = resource("/documents")
export const previewFile = (id) => apiRequest("/documents/" + id)
export const saveContact = (data) => apiRequest("/contact", "PATCH", data)
export const reviews = resource("/reviews")
export const drafts = resource("/drafts")
