import { office } from "./employee.service.js"
import { check, pick } from "../utils/check.js"
import { getDashboardService } from "./dashboard.service.js"
export const reportService = async (body, user) => {
  const data = await getDashboardService(body, user)
  return pick(data, "attendance employees departments salary tasks leaves settings holidays today")
}
export const settingsService = async (body) => {
  const settings = await office()
  settings.set(pick(body, "startTime endTime weeklyOff"))
  check(settings.startTime < settings.endTime, "End time must follow start time")
  return settings.save()
}
