export const PERMISSION_LABELS = {
  employees: "Employees",
  directory: "Departments & Designations",
  attendance: "Attendance",
  leaves: "Leave Management",
  salary: "Salary Management",
  tasks: "Tasks",
  notices: "Announcements & Holidays",
  reports: "Reports",
  settings: "Office Settings",
}
export const ADMIN_PERMISSIONS = Object.keys(PERMISSION_LABELS)
export const DEFAULT_ADMIN_PERMISSIONS = ADMIN_PERMISSIONS.filter((p) => p !== "settings")
export const can = (user, permission) =>
  !permission ||
  (user?.role === "Admin" &&
    (user.isSuperAdmin === true || (user.permissions || []).includes(permission)))
