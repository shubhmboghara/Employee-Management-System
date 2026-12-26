import assert from "node:assert/strict"
import { hours, attendanceRows, officeClosure } from "./src/utils/attendance.js"
import { reportRows } from "./src/utils/reports.js"
import { can, ADMIN_PERMISSIONS, DEFAULT_ADMIN_PERMISSIONS } from "./src/utils/rbac.js"

const employee = {
  _id: "1",
  name: "Mira",
  employeeId: "EMP001",
  joiningDate: "2025-01-01",
  department: { _id: "engineering", name: "Engineering" },
  designation: { name: "Developer" },
  active: true,
}
const row = {
  employee,
  date: "2025-01-02",
  checkIn: "2025-01-02T09:00:00+05:30",
  status: "Present",
}
const data = {
  employees: [employee],
  settings: { weeklyOff: "0,6" },
  holidays: [{ date: "2025-01-03" }],
  today: "2025-01-05",
  attendance: [row],
  salary: [{ employee, month: "2025-01", net: 100 }],
  tasks: [{ employee, title: "Review", deadline: "2025-01-02" }],
  leaves: [{ employee, start: "2024-12-31", end: "2025-01-01" }],
}
assert.equal(hours(row), "Missing checkout")
const overnight = { date: "2025-01-02", checkIn: "2025-01-02T22:30:00+05:30" }
assert.equal(hours(overnight, new Date("2025-01-03T02:30:00+05:30")), "4.00")
assert.equal(hours(overnight, new Date("2025-01-03T22:30:00+05:30")), "Missing checkout")
assert.equal(hours({ ...row, checkOut: "2025-01-02T17:30:00+05:30" }), "8.50")
assert.equal(officeClosure("2025-01-03", data.settings, data.holidays), "Holiday")
assert.equal(officeClosure("2025-01-04", data.settings, data.holidays), "Weekly Off")
assert.deepEqual(
  attendanceRows({ ...data, admin: false, user: employee }, "2025-01-01", data.today).map(
    (r) => r.status,
  ),
  ["Weekly Off", "Weekly Off", "Holiday", "Present", "Absent"],
)
assert.equal(
  attendanceRows({ ...data, admin: false, user: employee, today: "2025-01-06" }, "2025-01-06", "2025-01-06")[0].status,
  "Not Checked In",
)
for (const type of ["employees", "departments", "attendance", "salary", "tasks", "leaves"]) {
  const rows = (dept, id, query) =>
    reportRows(data, type, "2025-01-01", data.today, dept, id, query)
  assert.equal(rows("engineering", "1", "mira").length, type === "attendance" ? 5 : 1)
  assert.equal(rows("other", "", "").length, 0)
  assert.equal(rows("", "other", "").length, 0)
  assert.equal(rows("", "", "unmatched").length, 0)
}
console.log("PASS working hours, calendar and all six report filters")
assert.equal(can({ role: "Admin", isSuperAdmin: true, permissions: [] }, "settings"), true)
assert.equal(can({ role: "Admin", isSuperAdmin: false, permissions: ["leaves"] }, "leaves"), true)
assert.equal(can({ role: "Admin", isSuperAdmin: false, permissions: ["leaves"] }, "salary"), false)
assert.equal(can({ role: "Employee", permissions: ADMIN_PERMISSIONS }, "employees"), false)
assert.equal(DEFAULT_ADMIN_PERMISSIONS.includes("settings"), false)
console.log("PASS RBAC helper checks")

import { leaveEstimate } from "./src/utils/leave.js"
const calendar = {
  today: "2026-01-01", settings: { weeklyOff: "0", leavePolicy: "Working days" },
  holidays: [{ date: "2026-01-05" }], balances: [{ casual: 5 }], leaves: [],
}
const dates = { start: "2026-01-03", end: "2026-01-06", type: "Casual Leave" }
assert.deepEqual(leaveEstimate(dates, calendar), { days: 2, excluded: 2, available: 5 })
assert.ok(leaveEstimate({ ...dates, start: "2026-01-04", end: "2026-01-05" }, calendar).error)
calendar.settings.leavePolicy = "Calendar days"
assert.equal(leaveEstimate(dates, calendar).days, 4)
calendar.leaves.push({ ...dates, status: "Pending" })
assert.ok(leaveEstimate(dates, calendar).error)
console.log("PASS leave estimation, office closures and overlap warnings")

import { serviceDuration, expiryInfo, formatBytes } from "./src/utils/hrms.js"
assert.equal(serviceDuration("2024-01-01", "2026-03-01"), "2 yrs 2 mos")
assert.equal(serviceDuration("2026-01-01", "2026-01-11"), "10 days")
assert.equal(serviceDuration("2027-01-01", "2026-01-01"), "Not joined yet")
assert.equal(expiryInfo("2026-01-01", "2026-01-10").tone, "expired")
assert.equal(expiryInfo("2026-01-20", "2026-01-10").tone, "expiring")
assert.equal(expiryInfo("2026-05-01", "2026-01-10").tone, "valid")
assert.equal(formatBytes(512), "512 B")
assert.equal(formatBytes(2048), "2.0 KB")
console.log("PASS HRMS duration, expiry and byte formatting helpers")
