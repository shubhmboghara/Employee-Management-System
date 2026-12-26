import { model, text, date, ref, choice, money, adminPermissions } from "./fields.js"
const work = (field) => ({
  ...field,
  required: function () {
    return this.role === "Employee"
  },
})
export const User = model("User", {
  name: text,
  email: { ...text, unique: true, lowercase: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  password: { type: String, select: false },
  session: { type: String, select: false },
  role: choice("Employee", "Admin"),
  isSuperAdmin: { type: Boolean, default: false },
  permissions: { type: [String], enum: adminPermissions, default: [] },
  active: { type: Boolean, default: true },
  verified: { type: Boolean, default: false },
  employeeId: work({ ...text, unique: true, sparse: true }),
  phone: { type: String, match: /^[6-9]\d{9}$/ },
  department: work(ref("Department")),
  designation: work(ref("Designation")),
  gender: String,
  birthDate: { ...date, required: false },
  joiningDate: work(date),
  employmentType: choice("Full Time", "Part Time", "Contract", "Intern"),
  basicSalary: money,
  address: String,
  city: String,
  state: String,
  pin: { type: String, match: /^[1-9]\d{5}$/ },
  emergencyContact: {
    name: { type: String, trim: true, maxLength: 200 },
    relation: { type: String, trim: true, maxLength: 80 },
    phone: { type: String, match: /^[6-9]\d{9}$/ },
  },
  image: String,
})
