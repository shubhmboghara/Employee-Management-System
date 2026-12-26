import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import mongoose from "mongoose"
import app from "./src/app.js"
import connectDB from "./src/config/db.js"
import { User, Settings, LeaveBalance, Attendance, Leave } from "./src/models/index.js"
import { hashPassword } from "./src/services/auth.service.js"
import { shift, today } from "./src/utils/date.js"
assert.equal(process.env.NODE_ENV, "development")
assert.ok(
  process.env.mongoDb.split("?")[0].endsWith("/ems_demo"),
  "Tests require local ems_demo URI",
)
process.env.mongoDb = process.env.mongoDb.replace(
  "/ems_demo",
  "/ems_test_" + randomUUID().slice(0, 8),
)
process.env.SMTP_URL = ""
await connectDB()
const server = app.listen(0, "127.0.0.1")
await new Promise((resolve) => server.once("listening", resolve))
const base = "http://127.0.0.1:" + server.address().port + "/api"
const call = async (token, path, method = "GET", body, status = 200, cookie = "") => {
  const response = await fetch(base + path, {
    method,
    headers: {
      "X-EMS": "1",
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
      cookie,
    },
    body: JSON.stringify(body),
  })
  const { data, message } = await response.json()
  assert.equal(
    response.status,
    status,
    method + " " + path + " " + message + " (" + response.status + ")",
  )
  assert.ok(
    !JSON.stringify(data ?? null).includes('"password":') &&
      !JSON.stringify(data ?? null).includes('"session":'),
  )
  if (data?.accessToken) data.cookie = response.headers.get("set-cookie").split(";")[0]
  return data
}
try {
  const day = today(),
    password = "Test1" + randomUUID(),
    hash = await hashPassword(password)
  await User.create({
    name: "Manager",
    role: "Admin",
    isSuperAdmin: true,
    email: "admin@example.test",
    password: hash,
    verified: true,
  })
  const login = (email) => call("", "/auth/login", "POST", { email, password })
  // Root & health endpoints
  const rootRes = await fetch(base.replace("/api", "/"))
  assert.equal(rootRes.status, 200)
  const rootJson = await rootRes.json()
  assert.equal(rootJson.status, "ok")
  assert.ok(rootJson.timestamp)
  const healthRes = await fetch(base.replace("/api", "/health"))
  assert.equal(healthRes.status, 200)
  assert.equal((await fetch(base + "/auth/refresh-token", { method: "POST" })).status, 403)
  assert.equal(
    (
      await fetch(base + "/auth/login", {
        method: "POST",
        headers: { Origin: "https://invalid.example", "X-EMS": "1" },
      })
    ).status,
    403,
  )
  const first = await login("admin@example.test")
  let admin = (await call("", "/auth/refresh-token", "POST", {}, 200, first.cookie)).accessToken
  await call("", "/auth/refresh-token", "POST", {}, 401, first.cookie)
  await call("", "/auth/employee/login", "POST", { email: "admin@example.test", password }, 403)
  const adminScoped = await call("", "/auth/admin/login", "POST", { email: "admin@example.test", password })
  assert.ok(adminScoped.cookie.startsWith("adminRefreshToken="))
  const adminRotated = await call("", "/auth/admin/refresh-token", "POST", {}, 200, adminScoped.cookie)
  await call("", "/auth/employee/refresh-token", "POST", {}, 401, adminRotated.cookie)
  await call(adminRotated.accessToken, "/auth/admin/logout", "POST", {})
  admin = (await call("", "/auth/admin/login", "POST", { email: "admin@example.test", password })).accessToken
  const department = (await call(admin, "/departments", "POST", { name: "Sales" }, 201))._id
  const designation = (await call(admin, "/designations", "POST", { name: "Associate" }, 201))._id
  await Settings.create({ _id: "office", weeklyOff: String((new Date(day).getUTCDay() + 1) % 7) })
  const weeklyOff = String((new Date(day).getUTCDay() + 1) % 7)
  const schedule = { startTime: "09:00", endTime: "18:00", weeklyOff }
  await call(admin, "/settings", "PATCH", { ...schedule, endTime: "08:00" }, 400)
  await call(admin, "/settings", "PATCH", { ...schedule, weeklyOff: "0,0" }, 400)
  await call(admin, "/settings", "PATCH", { ...schedule, weeklyOff: "0,1,2,3,4,5,6" }, 400)
  assert.equal((await call(admin, "/settings", "PATCH", schedule)).startTime, "09:00")
  const extra = await call(admin, "/departments", "POST", { name: "Temporary" }, 201)
  await call(admin, "/departments/" + extra._id, "PATCH", { name: "Archived" })
  await call(admin, "/departments/" + extra._id, "DELETE")
  const job = await call(admin, "/designations", "POST", { name: "Intern" }, 201)
  await call(admin, "/designations/" + job._id, "PATCH", { name: "Trainee" })
  await call(admin, "/designations/" + job._id, "DELETE")
  const accounts = []
  for (const i of [1, 2]) {
    let otp
    const email = "employee" + i + "@example.test"
    const log = console.info
    console.info = (recipient, text) => {
      otp = text.match(/\d{6}/)[0]
    }
    try {
      const employee = await call(
        admin,
        "/employees",
        "POST",
        {
          email,
          name: "Employee " + i,
          phone: "987654321" + i,
          department,
          designation,
          joiningDate: day,
          basicSalary: 30000,
        },
        201,
      )
      assert.equal(employee.employeeId, "EMP00" + i)
    } finally {
      console.info = log
    }
    await call("", "/auth/reset-password", "POST", { email, password, otp })
    await call("", "/auth/reset-password", "POST", { email, password, otp }, 400)
    accounts.push(await login(email))
  }
  const [a, b] = accounts,
    token = a.accessToken,
    employee = a.user._id
  await call("", "/auth/admin/login", "POST", { email: a.user.email, password }, 403)
  await call("", "/auth/admin/refresh-token", "POST", {}, 401, a.cookie)
  console.log("PASS activation, refresh rotation and login")
  await call(admin, "/departments/" + department, "DELETE", undefined, 409)
  await call(token, "/employees", "GET", undefined, 403)
  await call(token, "/reports", "GET", undefined, 403)
  const profile = await call(token, "/profile", "PATCH", {
    basicSalary: 1,
    role: "Admin",
    isSuperAdmin: true,
    name: "Changed",
    active: false,
  })
  assert.equal(profile.basicSalary, 30000)
  assert.equal(profile.role, "Employee")
  assert.equal(profile.isSuperAdmin, false)
  await call(admin, "/designations/" + designation, "DELETE", undefined, 409)
  const pastHoliday = { date: shift(day, -1), title: "Past date" }
  await call(admin, "/holidays", "POST", pastHoliday, 400)
  const holiday = await call(admin, "/holidays", "POST", { date: day, title: "Company day" }, 201)
  await call(admin, "/holidays/" + holiday._id, "PATCH", pastHoliday, 400)
  await call(token, "/attendance/check-in", "POST", {}, 400)
  await call(admin, "/holidays/" + holiday._id, "PATCH", {
    title: "Rescheduled",
    date: shift(day, 7),
  })
  assert.equal((await call(token, "/holidays"))[0].title, "Rescheduled")
  await call(admin, "/holidays/" + holiday._id, "DELETE")
  console.log("PASS settings, directories and holiday closure")
  await call(token, "/attendance/check-out", "POST", {}, 409)
  const overnight = await Attendance.create({
    employee, date: shift(day, -1), status: "Present",
    checkIn: new Date(shift(day, -1) + "T23:59:59+05:30"),
  })
  await call(token, "/attendance/check-in", "POST", {}, 409)
  const closed = await call(token, "/attendance/check-out", "POST", {})
  assert.equal(closed._id, overnight.id)
  await call(token, "/attendance/check-in", "POST", {}, 201)
  await call(token, "/attendance/check-in", "POST", {}, 409)
  const instantOut = await call(token, "/attendance/check-out", "POST", {})
  assert.notEqual(instantOut.status, "Half Day", "0-hour checkout must not be Half Day")
  await call(token, "/attendance/check-out", "POST", {}, 409)
  const correction = {
    employee,
    date: day,
    reason: "Clock error",
    status: "Present",
    startTime: "09:00",
    endTime: "17:00",
  }
  await call(token, "/attendance", "POST", correction, 403)
  await call(admin, "/attendance", "POST", { ...correction, endTime: "08:00" }, 400)
  const corrected = await call(admin, "/attendance", "POST", correction)
  assert.equal(Date.parse(corrected.checkOut) - Date.parse(corrected.checkIn), 8 * 3600000)
  const upload = new FormData()
  upload.append("photo", new Blob(["invalid"], { type: "image/png" }), "wrong.png")
  assert.equal(
    (
      await fetch(base + "/profile/photo", {
        method: "POST",
        body: upload,
        headers: { Authorization: "Bearer " + token, "X-EMS": "1" },
      })
    ).status,
    400,
  )
  console.log("PASS attendance, origin checks, file rejection and restricted fields")
  const request = { type: "Paid Leave", start: shift(day, 2), end: shift(day, 3), reason: "Travel" }
  const leave = await call(token, "/leaves", "POST", request, 201)
  await call(token, "/leaves", "POST", request, 409)
  await call(b.accessToken, "/leaves/" + leave._id, "PATCH", { status: "Cancelled" }, 409)
  await call(admin, "/leaves/" + leave._id, "PATCH", { status: "Approved" })
  await call(admin, "/leaves/" + leave._id, "PATCH", { status: "Approved" }, 409)
  assert.equal((await LeaveBalance.findOne({ employee })).paid, 13)
  assert.equal(await Attendance.countDocuments({ leave: leave._id }), 2)
  const conflict = await call(token, "/leaves", "POST", { ...request, start: day, end: day }, 201)
  await call(admin, "/leaves/" + conflict._id, "PATCH", { status: "Approved" }, 409)
  assert.equal((await Leave.findById(conflict._id)).status, "Pending")
  assert.equal((await LeaveBalance.findOne({ employee })).paid, 13)
  console.log("PASS leave overlap, approval, rollback and synchronization")
  const working = { ...schedule, leavePolicy: "Working days" }
  await call(admin, "/settings", "PATCH", { ...schedule, leavePolicy: "Unknown" }, 400)
  await call(admin, "/settings", "PATCH", working)
  const span = { ...request, type: "Casual Leave", start: shift(day, 14), end: shift(day, 17) }
  const policyHoliday = await call(admin, "/holidays", "POST", { date: shift(day, 16), title: "Closed" }, 201)
  await call(token, "/leaves", "POST", { ...span, expectedDays: 4 }, 409)
  const before = (await LeaveBalance.findOne({ employee })).casual
  const mixed = await call(token, "/leaves", "POST", { ...span, expectedDays: 2 }, 201)
  assert.equal(mixed.days, 2)
  await call(admin, "/settings", "PATCH", { ...schedule, leavePolicy: "Calendar days" })
  await call(admin, "/holidays/" + policyHoliday._id, "DELETE")
  await call(admin, "/leaves/" + mixed._id, "PATCH", { status: "Approved" }, 409)
  assert.equal((await LeaveBalance.findOne({ employee })).casual, before)
  await call(admin, "/holidays", "POST", { date: shift(day, 16), title: "Closed" }, 201)
  await call(admin, "/leaves/" + mixed._id, "PATCH", { status: "Approved" })
  assert.equal((await LeaveBalance.findOne({ employee })).casual, before - 2)
  const records = await Attendance.find({ leave: mixed._id }).sort("date")
  assert.deepEqual(records.map((record) => record.date), [span.start, span.end])
  console.log("PASS leave policy, weekly offs, holiday changes, balance and attendance")
  await call(admin, "/leaves/" + conflict._id, "PATCH", { status: "Rejected" }, 400)
  await call(admin, "/leaves/" + conflict._id, "PATCH", {
    status: "Rejected",
    feedback: "Worked today",
  })
  const cancel = await call(
    token,
    "/leaves",
    "POST",
    { ...request, start: shift(day, 6), end: shift(day, 6) },
    201,
  )
  await call(token, "/leaves/" + cancel._id, "PATCH", { status: "Cancelled" })
  await call(admin, "/balances/" + employee, "PATCH", { casual: 999999, sick: 6, paid: 10 }, 400)
  await call(admin, "/balances/" + employee, "PATCH", { casual: 7, sick: 6, paid: 10 })
  assert.equal((await call(token, "/balances"))[0].paid, 10)
  const pay = { employee, month: day.slice(0, 7), allowances: 2300, bonus: 1000, deductions: 800 }
  await call(admin, "/salary", "POST", { ...pay, allowances: "NaN" }, 400)
  const salary = await call(admin, "/salary", "POST", pay, 201)
  assert.equal(salary.net, 32500)
  await call(admin, "/salary", "POST", pay, 409)
  await call(admin, "/salary/" + salary._id, "PATCH", {})
  await call(admin, "/salary/" + salary._id, "PATCH", {}, 409)
  const slip = "/salary/" + salary._id + "/slip"
  assert.ok((await call(token, slip)).startsWith("JVBER"))
  await call(b.accessToken, slip, "GET", undefined, 404)
  const task = await call(
    admin,
    "/tasks",
    "POST",
    { employee, title: "Review", priority: "High", deadline: day },
    201,
  )
  await call(b.accessToken, "/tasks/" + task._id, "PATCH", { status: "Completed" }, 404)
  const done = await call(token, "/tasks/" + task._id, "PATCH", {
    employee: b.user._id,
    status: "Completed",
    remarks: "Done",
  })
  assert.equal(done.employee, employee)
  assert.equal(done.status, "Completed")
  await call(admin, "/employees/" + employee, "PATCH", { basicSalary: 35000 })
  const report = await call(admin, "/reports")
  assert.equal(report.salary[0].basicSalary, 30000)
  assert.equal(report.employees.find((e) => e._id === employee).basicSalary, 35000)
  assert.equal(report.tasks[0].status, "Completed")
  await call(admin, "/tasks/" + task._id, "PATCH", { priority: "Urgent" })
  await call(admin, "/tasks/" + task._id, "DELETE")
  assert.equal((await call(token, "/tasks")).length, 0)
  assert.ok(
    !(await call(token, "/notifications")).some((n) => n.message === "New task • Review"),
    "Deleted task notification should be cleaned up",
  )
  console.log(
    "PASS correction, cancellation, rejection, balances, salary snapshot, reports and task edits",
  )
  const other = await call(b.accessToken, "/dashboard")
  for (const key of ["salary", "attendance", "leaves", "tasks", "notifications"])
    assert.equal(other[key].length, 0)
  assert.equal(other.employees, undefined)
  await call(admin, "/employees/" + employee, "PATCH", { active: false })
  await call(token, "/dashboard", "GET", undefined, 401)
  assert.equal((await call(admin, "/salary")).length, 1)
  await call(admin, "/employees/" + employee, "PATCH", { active: true })
  await call(token, "/dashboard", "GET", undefined, 401)
  await login(a.user.email)
  const note = await call(
    admin,
    "/announcements",
    "POST",
    { title: "Team meeting", message: "Friday" },
    201,
  )
  const [notification] = await call(b.accessToken, "/notifications")
  assert.equal(notification.read, false)
  await call(b.accessToken, "/notifications/" + notification._id, "PATCH", {})
  assert.equal((await call(b.accessToken, "/notifications"))[0].read, true)
  await call(b.accessToken, "/notifications/read-all", "PATCH", {})
  await call(admin, "/announcements/" + note._id, "DELETE")
  await call(b.accessToken, "/auth/change-password", "POST", {
    password: "Changed9abc",
    currentPassword: password,
  })
  await call(b.accessToken, "/dashboard", "GET", undefined, 401)
  const changed = await call("", "/auth/login", "POST", {
    email: b.user.email,
    password: "Changed9abc",
  })
  await call(changed.accessToken, "/auth/logout", "POST", {})
  await call("", "/auth/refresh-token", "POST", {}, 401, changed.cookie)
  let resetCode
  const output = console.info
  try {
    console.info = (email, text) => {
      resetCode = text.match(/\d{6}/)[0]
    }
    await call("", "/auth/forgot-password", "POST", { email: b.user.email })
  } finally {
    console.info = output
  }
  await call("", "/auth/reset-password", "POST", { email: b.user.email, password, otp: resetCode })
  const bFresh = await login(b.user.email)
  console.log("PASS password recovery using local OTP delivery")
  console.log(
    "PASS salary, PDF, tasks, isolation, deactivation, notifications, password change and logout",
  )
  // Super admin RBAC, promotion, permissions update, and revoke/demote checks
  const superDash = await call(admin, "/dashboard")
  assert.equal(superDash.admins.length, 1)
  assert.equal(superDash.admins[0].isSuperAdmin, true)
  await call(bFresh.accessToken, "/admins", "GET", undefined, 403)
  await call(bFresh.accessToken, "/employees/" + employee + "/promote", "PATCH", {}, 403)
  await call(admin, "/employees/" + superDash.admins[0]._id + "/promote", "PATCH", {}, 409)
  await call(admin, "/admins/" + superDash.admins[0]._id + "/permissions", "PATCH", { permissions: "" }, 403)
  await call(admin, "/admins/" + superDash.admins[0]._id + "/demote", "PATCH", {}, 403)
  await call(admin, "/employees/" + employee, "PATCH", { active: false })
  await call(admin, "/employees/" + employee + "/promote", "PATCH", {}, 400)
  await call(admin, "/employees/" + employee, "PATCH", { active: true })
  await call(admin, "/employees/" + employee + "/promote", "PATCH", { permissions: "invalid_perm" }, 400)
  const empFresh = await login(a.user.email)
  const promoted = await call(admin, "/employees/" + employee + "/promote", "PATCH", {
    permissions: "attendance,leaves",
  })
  assert.equal(promoted.role, "Admin")
  assert.equal(promoted.isSuperAdmin, false)
  assert.deepEqual(promoted.permissions, ["attendance", "leaves"])
  await call(empFresh.accessToken, "/dashboard", "GET", undefined, 401)
  await call("", "/auth/employee/login", "POST", { email: a.user.email, password }, 403)
  const newAdmin = await call("", "/auth/admin/login", "POST", { email: a.user.email, password })
  const newAdminDash = await call(newAdmin.accessToken, "/dashboard")
  assert.equal(newAdminDash.admins, undefined)
  assert.equal(newAdminDash.salary.length, 0)
  assert.equal(newAdminDash.tasks.length, 0)
  assert.equal(newAdminDash.employees[0].basicSalary, undefined)
  assert.equal(newAdminDash.employees[0].phone, undefined)
  assert.equal(newAdminDash.employees[0].email, undefined)
  assert.ok(newAdminDash.notifications.some((n) => n.message.includes("promoted to Admin")))
  // Missing permissions field must be rejected, not silently wipe permissions
  await call(admin, "/admins/" + employee + "/permissions", "PATCH", {}, 400)
  await call(admin, "/employees/" + b.user._id + "/invite", "POST", {}, 409)
  // Allowed modules
  await call(newAdmin.accessToken, "/attendance")
  await call(newAdmin.accessToken, "/leaves")
  // Denied modules
  await call(newAdmin.accessToken, "/admins", "GET", undefined, 403)
  await call(newAdmin.accessToken, "/admins/" + employee + "/permissions", "PATCH", { permissions: "" }, 403)
  await call(newAdmin.accessToken, "/admins/" + employee + "/demote", "PATCH", {}, 403)
  await call(newAdmin.accessToken, "/employees/" + b.user._id + "/promote", "PATCH", {}, 403)
  await call(newAdmin.accessToken, "/employees", "GET", undefined, 403)
  await call(newAdmin.accessToken, "/salary", "GET", undefined, 403)
  await call(newAdmin.accessToken, "/reports", "GET", undefined, 403)
  await call(newAdmin.accessToken, "/settings", "PATCH", schedule, 403)
  await call(newAdmin.accessToken, "/departments", "POST", { name: "Blocked" }, 403)
  await call(newAdmin.accessToken, "/announcements", "POST", { title: "No", message: "No" }, 403)
  await call(newAdmin.accessToken, "/tasks", "GET", undefined, 403)
  // Payroll preview needs the basic salary, without exposing unrelated profile details.
  await call(admin, "/admins/" + employee + "/permissions", "PATCH", { permissions: "salary" })
  const payroll = await call(newAdmin.accessToken, "/dashboard")
  const payee = payroll.employees.find((e) => e._id === b.user._id)
  assert.equal(payee.basicSalary, 30000)
  assert.equal(payee.phone, undefined)
  assert.equal(payee.email, undefined)
  await call(newAdmin.accessToken, "/employees", "GET", undefined, 403)
  await call(admin, "/admins/" + employee + "/permissions", "PATCH", { permissions: "tasks" })
  const restricted = await call(newAdmin.accessToken, "/dashboard")
  assert.equal(restricted.employees[0].basicSalary, undefined)
  assert.equal(restricted.salary.length, 0)
  console.log("PASS salary-only preview and permission removal")
  // Super admin updates permissions — takes effect immediately
  const updatedAdmin = await call(admin, "/admins/" + employee + "/permissions", "PATCH", {
    permissions: "employees,settings",
  })
  assert.deepEqual(updatedAdmin.permissions, ["employees", "settings"])
  await call(newAdmin.accessToken, "/employees")
  await call(newAdmin.accessToken, "/settings", "PATCH", schedule)
  await call(newAdmin.accessToken, "/attendance", "GET", undefined, 403)
  const adminsAfter = await call(admin, "/admins")
  assert.equal(adminsAfter.length, 2)
  assert.ok(!(await call(admin, "/employees")).some((e) => e._id === employee))
  // Super admin revokes/demotes back to Employee
  const demoted = await call(admin, "/admins/" + employee + "/demote", "PATCH", {})
  assert.equal(demoted.role, "Employee")
  assert.deepEqual(demoted.permissions, [])
  await call(newAdmin.accessToken, "/dashboard", "GET", undefined, 401)
  await call("", "/auth/admin/login", "POST", { email: a.user.email, password }, 403)
  const restored = await call("", "/auth/employee/login", "POST", { email: a.user.email, password })
  const restoredDash = await call(restored.accessToken, "/dashboard")
  assert.ok(restoredDash.notifications.some((n) => n.message.includes("revoked")))
  assert.equal((await call(admin, "/admins")).length, 1)
  assert.ok((await call(admin, "/employees")).some((e) => e._id === employee))
  console.log("PASS RBAC permissions, super admin promote/update/demote")

  // ===== HRMS UPGRADES END-TO-END INTEGRATION TESTS =====
  // 1. Attendance Regularization
  const empA = await call("", "/auth/employee/login", "POST", { email: a.user.email, password })
  const empB = await call("", "/auth/employee/login", "POST", { email: b.user.email, password })
  const regReq = {
    date: day,
    requestType: "Missing Both",
    requestedStatus: "Present",
    requestedCheckIn: "09:15",
    requestedCheckOut: "18:00",
    reason: "Biometric reader offline",
  }
  const reg = await call(empA.accessToken, "/regularizations", "POST", regReq, 201)
  await call(empA.accessToken, "/regularizations", "POST", regReq, 409)
  await call(empA.accessToken, "/regularizations/" + reg._id, "PATCH", { status: "Approved" }, 403)
  await call(admin, "/regularizations/" + reg._id, "PATCH", { status: "Rejected" }, 400)
  await call(admin, "/regularizations/" + reg._id, "PATCH", { status: "Rejected", feedback: "Please confirm exact out time" })
  const reg2 = await call(empA.accessToken, "/regularizations", "POST", { ...regReq, requestedCheckOut: "18:10" }, 201)
  await call(admin, "/regularizations/" + reg2._id, "PATCH", { status: "Approved" })
  const empAAtt = await call(empA.accessToken, "/attendance")
  const synced = empAAtt.find((x) => x.date === day)
  assert.ok(synced && synced.status === "Present" && synced.reason.includes("Regularized:"))
  assert.equal((await call(empB.accessToken, "/regularizations")).length, 0)
  console.log("PASS attendance regularization workflow & attendance sync")

  // 2. Profile upgrade (emergency contact) & Career/Salary History
  await call(empA.accessToken, "/profile", "PATCH", { emergencyContactPhone: "12345" }, 400)
  const ecProf = await call(empA.accessToken, "/profile", "PATCH", {
    emergencyContactName: "Rina Shah",
    emergencyContactRelation: "Sister",
    emergencyContactPhone: "9876501234",
    phone: "9876543211",
    gender: "Female",
    birthDate: "1998-05-12",
    address: "10 Park Rd",
    city: "Surat",
    state: "Gujarat",
    pin: "395001",
  })
  assert.equal(ecProf.emergencyContact.name, "Rina Shah")
  assert.equal(ecProf.emergencyContact.phone, "9876501234")
  const dept2 = (await call(admin, "/departments", "POST", { name: "Product" }, 201))._id
  const desig2 = (await call(admin, "/designations", "POST", { name: "Lead" }, 201))._id
  await call(admin, "/employees/" + employee, "PATCH", {
    department: dept2,
    designation: desig2,
    changeReason: "Annual transfer",
  })
  await call(admin, "/employees/" + employee + "/salary-revisions", "POST", {
    newSalary: 42000,
    effectiveDate: day,
    reason: "Performance increment",
  }, 201)
  const hist = await call(empA.accessToken, "/profile/history")
  for (const t of ["Joined", "Department Transfer", "Designation Change", "Salary Revision"])
    assert.ok(hist.some((h) => h.type === t), "Missing history type: " + t)
  await call(empB.accessToken, "/employees/" + employee + "/history", "GET", undefined, 404)
  console.log("PASS employee profile emergency contact, transfer/promotion & salary revision history")

  // 3. Employee Document Management & Expiry Alerts
  const uploadDoc = async (tok, buf, mime, fname, fields) => {
    const fd = new FormData()
    for (const [k, v] of Object.entries(fields)) fd.append(k, v)
    fd.append("file", new Blob([buf], { type: mime }), fname)
    return fetch(base + "/documents", {
      method: "POST",
      headers: { Authorization: "Bearer " + tok, "X-EMS": "1" },
      body: fd,
    })
  }
  const fakePdf = await uploadDoc(empA.accessToken, Buffer.from("not-a-pdf"), "application/pdf", "fake.pdf", {
    title: "Fake ID",
    category: "ID Proof",
  })
  assert.equal(fakePdf.status, 400)
  const realPdfBytes = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF")
  const expSoon = shift(day, 10)
  const up1Res = await uploadDoc(empA.accessToken, realPdfBytes, "application/pdf", "id.pdf", {
    title: "Aadhaar Card",
    category: "ID Proof",
    expiryDate: expSoon,
  })
  assert.equal(up1Res.status, 201)
  const doc1 = (await up1Res.json()).data
  const realPng = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex")
  const up2Res = await uploadDoc(empA.accessToken, realPng, "image/png", "addr.png", {
    title: "Utility Bill",
    category: "Address Proof",
  })
  assert.equal(up2Res.status, 201)
  const doc2 = (await up2Res.json()).data
  // Restricted access checks
  await call(empB.accessToken, "/documents/" + doc1._id + "/file", "GET", undefined, 404)
  await call(empB.accessToken, "/documents/" + doc1._id, "DELETE", undefined, 404)
  // Admin verifies doc1, rejects doc2
  await call(admin, "/documents/" + doc1._id, "PATCH", { status: "Verified" })
  await call(empA.accessToken, "/documents/" + doc1._id, "DELETE", undefined, 403)
  await call(admin, "/documents/" + doc2._id, "PATCH", { status: "Rejected" }, 400)
  await call(admin, "/documents/" + doc2._id, "PATCH", { status: "Rejected", verificationNote: "Blurry scan" })
  const dl = await call(empA.accessToken, "/documents/" + doc1._id + "/file")
  assert.equal(Buffer.from(dl.contentBase64, "base64").toString("ascii").slice(0, 5), "%PDF-")
  const empADash = await call(empA.accessToken, "/dashboard")
  assert.ok(empADash.notifications.some((n) => n.message.includes("expiring soon")))
  await call(empA.accessToken, "/documents/" + doc2._id, "DELETE")
  console.log("PASS document magic-byte check, access control, verify/reject & expiry alerts")

  // 4. Employee Onboarding
  const empOnb = await call(empA.accessToken, "/onboarding")
  assert.equal(empOnb.profile.percent, 100)
  assert.equal(empOnb.documents.find((d) => d.category === "ID Proof").verified, true)
  const empTask = empOnb.checklist.find((i) => i.owner === "Employee")
  const admTask = empOnb.checklist.find((i) => i.owner === "Admin")
  await call(empA.accessToken, "/onboarding/items/" + admTask._id, "PATCH", { completed: true }, 403)
  await call(empA.accessToken, "/onboarding/items/" + empTask._id, "PATCH", { completed: true })
  const custom = await call(admin, "/onboarding/" + employee + "/items", "POST", { title: "Issue ID badge", owner: "Admin" }, 201)
  await call(admin, "/onboarding/items/" + custom._id, "PATCH", { completed: true })
  await call(admin, "/onboarding/items/" + custom._id, "DELETE")
  console.log("PASS employee onboarding progress, profile sync, doc check & checklist RBAC")

  // 5. Leave Management Enhancements (Timeline, Cancel Request, Refund & Balance History)
  const lvFuture = await call(empA.accessToken, "/leaves", "POST", {
    type: "Casual Leave",
    start: shift(day, 20),
    end: shift(day, 21),
    reason: "Family trip",
  }, 201)
  await call(admin, "/leaves/" + lvFuture._id, "PATCH", { status: "Approved" })
  const balAfterApp = (await call(empA.accessToken, "/balances"))[0].casual
  await call(empA.accessToken, "/leaves/" + lvFuture._id + "/cancel-request", "PATCH", { reason: "Trip postponed" })
  await call(admin, "/leaves/" + lvFuture._id + "/cancel-decision", "PATCH", { status: "Rejected" }, 400)
  await call(admin, "/leaves/" + lvFuture._id + "/cancel-decision", "PATCH", { status: "Approved", feedback: "Approved refund" })
  assert.equal((await call(empA.accessToken, "/balances"))[0].casual, balAfterApp + 2)
  assert.equal(await Attendance.countDocuments({ leave: lvFuture._id }), 0)
  const lvDoc = await Leave.findById(lvFuture._id).lean()
  assert.ok(lvDoc.timeline.map((e) => e.action).includes("Cancellation Approved"))
  const balHist = await call(empA.accessToken, "/balance-history")
  for (const src of ["manual", "approval", "cancellation"])
    assert.ok(balHist.some((h) => h.source === src), "Missing balance history source: " + src)
  console.log("PASS leave timeline, approved leave cancellation refund & balance history")

  // 6. Payroll Enhancements (Draft -> Edit -> Finalize -> Pay with paymentRef, Draft hidden from employee)
  const prevMonth = shift(day.slice(0, 7) + "-01", -15).slice(0, 7)
  // Adjust employee B's joiningDate so prevMonth is valid for testing
  await User.updateOne({ _id: b.user._id }, { joiningDate: prevMonth + "-01" })
  const draftPay = await call(admin, "/salary", "POST", {
    employee: b.user._id,
    month: prevMonth,
    allowances: 1000,
    bonus: 500,
    deductions: 200,
    status: "Draft",
    notes: "Draft review",
  }, 201)
  assert.equal(draftPay.status, "Draft")
  assert.equal((await call(empB.accessToken, "/salary")).length, 0)
  await call(empB.accessToken, "/salary/" + draftPay._id + "/slip", "GET", undefined, 404)
  await call(admin, "/salary/" + draftPay._id, "PATCH", { status: "Paid" }, 409)
  const editedDraft = await call(admin, "/salary/" + draftPay._id, "PATCH", { bonus: 2000 })
  assert.equal(editedDraft.bonus, 2000)
  const finalized = await call(admin, "/salary/" + draftPay._id, "PATCH", { status: "Pending" })
  assert.equal(finalized.status, "Pending")
  assert.equal((await call(empB.accessToken, "/salary")).length, 1)
  await call(admin, "/salary/" + draftPay._id, "PATCH", { bonus: 9999 }, 409)
  await call(admin, "/salary/" + draftPay._id, "DELETE", undefined, 409)
  const paidRef = await call(admin, "/salary/" + draftPay._id, "PATCH", { paymentRef: "UTR20261226001" })
  assert.equal(paidRef.paymentRef, "UTR20261226001")
  assert.equal(paidRef.status, "Paid")
  // Draft deletion test
  const prevMonth2 = shift(prevMonth + "-01", -15).slice(0, 7)
  await User.updateOne({ _id: b.user._id }, { joiningDate: prevMonth2 + "-01" })
  const draftDel = await call(admin, "/salary", "POST", { employee: b.user._id, month: prevMonth2, status: "Draft" }, 201)
  await call(admin, "/salary/" + draftDel._id, "DELETE")
  console.log("PASS payroll Draft/Finalize/Delete workflow, employee draft hiding & paymentRef")

  // 7. Audit Logs (Super Admin only, sanitized, multi-module)
  await call(empA.accessToken, "/audit-logs", "GET", undefined, 403)
  await call(admin, "/employees/" + b.user._id + "/promote", "PATCH", { permissions: "employees,salary" })
  const regularAdmin = await call("", "/auth/admin/login", "POST", { email: b.user.email, password })
  await call(regularAdmin.accessToken, "/audit-logs", "GET", undefined, 403)
  const logs = await call(admin, "/audit-logs?limit=100")
  assert.ok(logs.total > 10)
  const mods = new Set(logs.items.map((l) => l.module))
  for (const m of ["employees", "attendance", "leaves", "salary", "documents", "onboarding", "rbac", "settings"])
    assert.ok(mods.has(m), "Missing audit log module: " + m)
  const serialized = JSON.stringify(logs.items).toLowerCase()
  assert.ok(!serialized.includes('"password"') && !serialized.includes('"session"') && !serialized.includes("contentbase64"))
  console.log("PASS super-admin audit logs coverage and secret sanitization")
} finally {
  server.close()
  if (/^ems_test_[a-f0-9]{8}$/.test(mongoose.connection.name))
    await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
}
