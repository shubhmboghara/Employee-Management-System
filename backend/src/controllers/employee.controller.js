import { controller } from "./controller.js"
import * as employees from "../services/employee.service.js"
export const createEmployeeController = controller(
  employees.createEmployeeService,
  "name email phone department designation joiningDate basicSalary",
  201,
)
export const updateEmployeeController = controller(employees.updateEmployeeService)
export const resendInviteController = controller(employees.resendInviteService)
export const getAllEmployeesController = controller(employees.getAllEmployeesService)
export const getAdminsController = controller(employees.getAdminsService)
export const promoteEmployeeController = controller(employees.promoteEmployeeService)
export const updateAdminPermissionsController = controller(employees.updateAdminPermissionsService)
export const demoteAdminController = controller(employees.demoteAdminService)
export const profileController = controller(employees.profileService)
export const photoController = controller(employees.photoService)
