import { model, text, choice } from "./fields.js"
export const Settings = model("Settings", {
  leavePolicy: choice("Calendar days", "Working days"),
  _id: String,
  sequence: { type: Number, default: 0 },
  startTime: { ...text, default: "09:30", match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  endTime: { ...text, default: "18:00", match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  weeklyOff: { type: String, default: "0", match: /^[0-6](,[0-6])*$/ },
})
