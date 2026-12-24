import { model, text } from "./fields.js"
export const Department = model("Department", { name: { ...text, unique: true }, revision: Number })
