import { model, employee, text } from "./fields.js"
export const OTP = model("OTP", {
  employee: { ...employee, unique: true },
  digest: text,
  expiresAt: { type: Date, expires: 0 },
  attempts: Number,
})
