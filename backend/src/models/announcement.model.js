import { model, text } from "./fields.js"
export const Announcement = model("Announcement", {
  title: text,
  message: { ...text, maxLength: 4000 },
})
