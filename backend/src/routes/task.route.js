import { Router } from "express"
import { adminOnly } from "../middleware/auth.middleware.js"
import * as tasks from "../controllers/task.controller.js"
const router = Router()
router.post("/tasks", adminOnly, tasks.createTaskController)
router.patch("/tasks/:id", tasks.updateTaskController)
router.delete("/tasks/:id", adminOnly, tasks.deleteTaskController)
export default router
