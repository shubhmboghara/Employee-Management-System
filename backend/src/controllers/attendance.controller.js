import { controller } from "./controller.js"
import * as service from "../services/attendance.service.js"
export const checkInController = controller(service.checkInService, "", 201)
export const checkOutController = controller(service.checkOutService)
export const correctionController = controller(
  service.correctService,
  "employee date status reason",
)
export const applyController = controller(service.applyService, "type start end reason", 201)
export const decideController = controller(service.decideService, "status")
export const balanceController = controller(service.balanceService, "casual sick paid")
