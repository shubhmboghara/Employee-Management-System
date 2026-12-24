import { createSlice } from "@reduxjs/toolkit"
const workspace = createSlice({
  name: "workspace",
  initialState: { data: null },
  reducers: {
    loaded: (state, action) => {
      state.data = action.payload
    },
  },
})
export const { loaded } = workspace.actions
export default workspace.reducer
