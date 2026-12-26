import { model, employee, ref, text, choice } from "./fields.js"
export const OnboardingItem = model("OnboardingItem", {
  employee,
  key: { type: String, trim: true, maxLength: 80 },
  title: text,
  description: { type: String, trim: true, maxLength: 500 },
  owner: choice("Employee", "Admin"),
  required: { type: Boolean, default: true },
  completed: { type: Boolean, default: false },
  completedAt: Date,
  completedBy: { ...ref("User"), required: false },
})
