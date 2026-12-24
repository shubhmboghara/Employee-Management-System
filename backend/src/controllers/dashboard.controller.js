import { controller } from "./controller.js"
import { getDashboardService } from "../services/dashboard.service.js"
export const getDashboardController = controller(getDashboardService)
