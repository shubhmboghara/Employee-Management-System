import { resource } from "./apiClient"
export const leaves = resource("/leaves"),
  balances = resource("/balances")
