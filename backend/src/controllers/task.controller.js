import { controller } from "./controller.js"
import { saveTaskService, deleteTaskService } from "../services/task.service.js"
export const createTaskController = controller(
  saveTaskService,
  "employee title deadline priority",
  201,
)
export const updateTaskController = controller(saveTaskService)
export const deleteTaskController = controller(deleteTaskService)
