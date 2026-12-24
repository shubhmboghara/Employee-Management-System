import { model, text } from "./fields.js"
export const Designation = model("Designation", {
  name: { ...text, unique: true },
  revision: Number,
})
