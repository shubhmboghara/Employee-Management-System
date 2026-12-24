import { Router } from "express"
import { requirePermission } from "../middleware/auth.middleware.js"
import * as tasks from "../controllers/task.controller.js"
const router = Router()
router.post("/tasks", requirePermission("tasks"), tasks.createTaskController)
router.patch("/tasks/:id", tasks.updateTaskController)
router.delete("/tasks/:id", requirePermission("tasks"), tasks.deleteTaskController)
export default router
