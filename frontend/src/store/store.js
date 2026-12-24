import { configureStore } from "@reduxjs/toolkit"
import workspace from "../features/workspaceSlice"
export const store = configureStore({ reducer: { workspace } })
