import { configureStore } from "@reduxjs/toolkit"
import theme from "../features/themeSlice"
import workspace from "../features/workspaceSlice"
export const store = configureStore({ reducer: { theme, workspace } })
