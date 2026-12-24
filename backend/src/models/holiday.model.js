import { model, text, date } from "./fields.js"
export const Holiday = model("Holiday", { title: text, date: { ...date, unique: true } })
