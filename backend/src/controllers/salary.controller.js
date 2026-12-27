import { controller } from "./controller.js"
import { finalizeService, generateSalaryService, paidService, slipService } from "../services/salary.service.js"
export const generateSalaryController = controller(generateSalaryService, "employee month", 201)
export const paidController = controller(paidService)
export const slipController = controller(slipService)
export const finalizeController = controller(finalizeService, "decision")
