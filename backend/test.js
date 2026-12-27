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
process.env.IMAGEKIT_PRIVATE_KEY = ""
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
  assert.equal((await healthRes.json()).version, "1.3.0")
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
  const adminScoped = await call("", "/auth/admin/login", "POST", {
    email: "admin@example.test",
    password,
  })
  assert.ok(adminScoped.cookie.startsWith("adminRefreshToken="))
  const adminRotated = await call(
    "",
    "/auth/admin/refresh-token",
    "POST",
    {},
    200,
    adminScoped.cookie,
  )
  await call("", "/auth/employee/refresh-token", "POST", {}, 401, adminRotated.cookie)
  await call(adminRotated.accessToken, "/auth/admin/logout", "POST", {})
  admin = (await call("", "/auth/admin/login", "POST", { email: "admin@example.test", password }))
    .accessToken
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
    employee,
    date: shift(day, -1),
    status: "Present",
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
  const policyHoliday = await call(
    admin,
    "/holidays",
    "POST",
    { date: shift(day, 16), title: "Closed" },
    201,
  )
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
  assert.deepEqual(
    records.map((record) => record.date),
    [span.start, span.end],
  )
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
  const salary = await call(admin, "/drafts", "POST", pay, 201)
  assert.equal(salary.net, 32500)
  await call(admin, "/salary", "POST", pay, 409)
  assert.equal((await call(token, "/salary")).length, 0)
  await call(token, "/drafts/" + salary._id, "PATCH", { decision: "Approve" }, 403)
  await call(admin, "/drafts/" + salary._id, "PATCH", { decision: "Approve" })
  await call(admin, "/drafts/" + salary._id, "PATCH", { decision: "Approve" }, 404)
  await call(admin, "/salary/" + salary._id, "PATCH", { reference: "TEST-01" })
  assert.equal((await call(token, "/salary"))[0].reference, "TEST-01")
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
  assert.equal(done.updates[0].portal, "Employee")
  assert.equal(done.updates[0].note, "Done")
  const feedback = await call(admin, "/tasks/" + task._id, "PATCH", { remarks: "Reviewed" })
  assert.equal(feedback.updates[1].portal, "Admin")
  assert.equal((await call(token, "/tasks"))[0].updates[1].note, "Reviewed")
  assert.ok((await call(token, "/notifications")).some(n => n.message === "New feedback • Review"))
  await call(admin, "/employees/" + employee, "PATCH", { basicSalary: 35000 })
  const report = await call(admin, "/reports")
  assert.equal(report.salary[0].basicSalary, 30000)
  assert.equal(report.employees.find((e) => e._id === employee).basicSalary, 35000)
  assert.equal(report.tasks[0].status, "Completed")
  await call(admin, "/tasks/" + task._id, "PATCH", { priority: "Urgent" })
  const reassigned = await call(admin, "/tasks/" + task._id, "PATCH", { employee: b.user._id })
  assert.equal(reassigned.updates.length, 0)
  assert.equal(reassigned.remarks, "")
  assert.equal((await call(token, "/tasks")).length, 0)
  console.log("PASS shared task updates, feedback, reassignment privacy")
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
  {
    const assignment = "/assignments/" + employee
    await call(token, assignment, "PATCH", {}, 403)
    await call(admin, assignment, "PATCH", { manager: b.user._id, shiftStart: "08:00", shiftEnd: "17:00" })
    await call(admin, "/assignments/" + b.user._id, "PATCH", { manager: employee }, 400)
    await call(admin, "/company", "PATCH", { company: "Example", contactEmail: "office@example.test" })
    const mine = await call(token, "/dashboard")
    assert.equal(mine.manager.name, b.user.name)
    assert.equal(mine.user.shiftStart, "08:00")
    assert.equal(mine.settings.company, "Example")
    assert.ok(mine.team.length && mine.team.every(person => !("basicSalary" in person || "phone" in person)))
    await call(token, "/id-card", "GET", undefined, 409)
    const sharp = (await import("sharp")).default
    async function sendPhoto(width, path = "/profile/photo", auth = token) {
      const bytes = await sharp({ create: { width, height: 500, channels: 3, background: "blue" } }).png().toBuffer()
      const form = new FormData()
      form.append("photo", new Blob([bytes], { type: "image/png" }), "photo.png")
      return fetch(base + path, { method: "POST", body: form, headers: { Authorization: "Bearer " + auth, "X-EMS": "1" } })
    }
    assert.equal((await sendPhoto(399)).status, 400)
    assert.equal((await sendPhoto(400, "/employees/" + b.user._id + "/photo")).status, 403)
    const uploaded = await sendPhoto(400)
    assert.equal(uploaded.status, 200)
    assert.ok(!(await uploaded.text()).includes("cardPhoto"))
    const pdf = Buffer.from(await call(token, "/id-card"), "base64")
    assert.equal(pdf.subarray(0,4).toString(), "%PDF")
    assert.ok(pdf.includes(Buffer.from("/Subtype /Image")))
    assert.equal((await sendPhoto(640, "/employees/" + employee + "/photo", admin)).status, 200)
    await call(b.accessToken, "/id-card", "GET", undefined, 409)
    console.log("PASS mandatory photo, minimum dimensions, admin replacement, privacy and PDF image")
    const body = { kind: "Work from home", reason: "Travel", date: day }
    const request = await call(token, "/requests", "POST", body, 201)
    await call(token, "/requests", "POST", body, 409)
    const overview = await call(admin, "/dashboard")
    assert.ok(overview.team.some(e => e._id === employee))
    assert.ok(overview.notifications.some(n => n.link === "/requests"))
    const path = "/requests/" + request._id
    await call(b.accessToken, path, "PATCH", { status: "Cancelled" }, 409)
    await call(token, path, "PATCH", { status: "Approved" }, 403)
    await call(admin, path, "PATCH", { status: "Approved", response: "Agreed" })
    await call(admin, path, "PATCH", { status: "Rejected", response: "Late" }, 409)
    const gear = { name: "Laptop", tag: "QA-100", employee }
    const asset = await call(admin, "/assets", "POST", gear, 201)
    await call(admin, "/assets", "POST", gear, 409)
    const outsider = await call(b.accessToken, "/dashboard")
    assert.equal(outsider.requests.length + outsider.assets.length, 0)
    const updated = await call(token, "/dashboard")
    assert.equal(updated.requests[0].response, "Agreed")
    assert.equal(updated.assets[0].tag, gear.tag)
    await call(admin, "/assets/" + asset._id, "PATCH", {})
    await call(admin, assignment, "PATCH", {})
    console.log("PASS manager cycles, team privacy, ID PDF, shifts, requests, asset isolation")
  }
  {
    const other = b.accessToken
    const doc = new FormData()
    const pixels = await (
      await import("sharp")
    )
      .default({
        create: {
          width: 10,
          height: 10,
          channels: 3,
          background: "white",
        },
      })
      .png()
      .toBuffer()
    doc.append("category", "Identity")
    doc.append("expiry", shift(day, 12))
    doc.append("document", new Blob([pixels], { type: "image/png" }), "id.png")
    const upload = await fetch(base + "/documents", {
      method: "POST",
      body: doc,
      headers: { "X-EMS": "1", Authorization: "Bearer " + token },
    })
    assert.equal(upload.status, 201)
    await call(token, "/contact", "PATCH", {
      name: "Contact",
      relationship: "Sibling",
      phone: "9876543210",
    })
    const mine = await call(token, "/dashboard")
    assert.ok(mine.notifications.some((row) => row.category === "document"))
    const file = mine.documents[0]
    assert.equal(file.image, undefined)
    assert.equal((await call(other, "/dashboard")).contacts.length, 0)
    await call(other, "/documents/" + file._id, "GET", undefined, 404)
    const preview = await call(admin, "/documents/" + file._id)
    assert.ok(preview.image.length > 0)
    const verify = { status: "Verified", version: preview.version }
    await call(token, "/documents/" + file._id, "PATCH", verify, 403)
    await call(admin, "/documents/" + file._id, "PATCH", verify)
    await call(admin, "/documents/" + file._id, "PATCH", verify, 409)
    assert.equal((await call(token, "/dashboard")).documents[0].status, "Verified")
    assert.ok(mine.history.some((e) => e.action === "Salary revision"))
    assert.ok(mine.history.every((e) => e.employee._id === employee))
    console.log(
      "PASS private document upload, preview, verification, emergency contact and career history",
    )
    const decide = (id, status = "Approved", code = 200) =>
      call(admin, "/reviews/" + id, "PATCH", { status, feedback: "Reviewed" }, code)
    await call(other, "/reviews", "POST", { leave: leave._id, reason: "Changed" }, 404)
    const cancelRequest = await call(
      token,
      "/reviews",
      "POST",
      { leave: leave._id, reason: "Changed" },
      201,
    )
    await decide(cancelRequest._id)
    await decide(cancelRequest._id, "Approved", 409)
    assert.equal((await LeaveBalance.findOne({ employee })).paid, 12)
    assert.equal(await Attendance.countDocuments({ leave: leave._id }), 0)
    await User.updateOne({ _id: b.user._id }, { joiningDate: shift(day, -10) })
    const correction = {
      date: shift(day, -4),
      startTime: "09:00",
      endTime: "18:00",
      reason: "Forgot punch",
    }
    const pending = await call(other, "/reviews", "POST", correction, 201)
    await call(other, "/reviews", "POST", correction, 409)
    await call(token, "/reviews/" + pending._id, "PATCH", { status: "Approved" }, 403)
    await decide(pending._id, "Rejected")
    const resubmitted = await call(other, "/reviews", "POST", correction, 201)
    await decide(resubmitted._id)
    assert.equal(
      (await Attendance.findOne({ employee: b.user._id, date: correction.date })).status,
      "Present",
    )
    console.log(
      "PASS correction rejection, resubmission, approval and exactly-once cancellation refund",
    )
  }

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
  await call(
    admin,
    "/admins/" + superDash.admins[0]._id + "/permissions",
    "PATCH",
    { permissions: "" },
    403,
  )
  await call(admin, "/admins/" + superDash.admins[0]._id + "/demote", "PATCH", {}, 403)
  await call(admin, "/employees/" + employee, "PATCH", { active: false })
  await call(admin, "/employees/" + employee + "/promote", "PATCH", {}, 400)
  await call(admin, "/employees/" + employee, "PATCH", { active: true })
  await call(
    admin,
    "/employees/" + employee + "/promote",
    "PATCH",
    { permissions: "invalid_perm" },
    400,
  )
  const empFresh = await login(a.user.email)
  const promoted = await call(admin, "/employees/" + employee + "/promote", "PATCH", {
    permissions: "attendance,leaves",
  })
  assert.equal(promoted.role, "Admin")
  assert.equal(promoted.isSuperAdmin, false)
  assert.deepEqual(promoted.permissions, ["attendance", "leaves"])
  await call(empFresh.accessToken, "/dashboard", "GET", undefined, 401)
  const newAdmin = await call("", "/auth/admin/login", "POST", { email: a.user.email, password })
  // Promoted senior employees (non-super admins with employeeId) can also use the Employee Portal simultaneously
  const dualEmp = await call("", "/auth/employee/login", "POST", { email: a.user.email, password })
  assert.ok(dualEmp.cookie.startsWith("refreshToken="))
  const dualEmpDash = await call(dualEmp.accessToken, "/dashboard")
  assert.equal(dualEmpDash.admins, undefined)
  assert.equal(dualEmpDash.employees, undefined)
  assert.equal(dualEmpDash.settings.sequence, undefined)
  assert.ok(dualEmpDash.attendance.every((r) => String(r.employee?._id || r.employee) === employee))
  assert.ok(dualEmpDash.leaves.every((r) => String(r.employee?._id || r.employee) === employee))
  assert.ok(dualEmpDash.salary.every((r) => String(r.employee?._id || r.employee) === employee))
  // Employee portal token cannot access admin endpoints or swap cookies to admin refresh
  await call("", "/auth/admin/refresh-token", "POST", {}, 401, dualEmp.cookie)
  await call(dualEmp.accessToken, "/employees", "GET", undefined, 403)
  await call(dualEmp.accessToken, "/auth/admin/logout", "POST", {}, 403)
  await call(dualEmp.accessToken, "/attendance", "POST", correction, 403)
  // Self-service leave apply & cancel works on Employee Portal for promoted admin
  const dualLeave = await call(
    dualEmp.accessToken,
    "/leaves",
    "POST",
    { type: "Unpaid Leave", start: shift(day, 25), end: shift(day, 25), reason: "Dual check" },
    201,
  )
  await call(dualEmp.accessToken, "/leaves/" + dualLeave._id, "PATCH", { status: "Cancelled" })
  // Logging out of Employee Portal leaves the Admin Console session active
  const dualEmpRot = await call("", "/auth/employee/refresh-token", "POST", {}, 200, dualEmp.cookie)
  await call(dualEmpRot.accessToken, "/auth/employee/logout", "POST", {})
  await call(dualEmpRot.accessToken, "/dashboard", "GET", undefined, 401)
  await call(newAdmin.accessToken, "/dashboard")
  const dualEmp2 = await call("", "/auth/employee/login", "POST", { email: a.user.email, password })
  const newAdminDash = await call(newAdmin.accessToken, "/dashboard")
  assert.equal(newAdminDash.admins, undefined)
  assert.equal(newAdminDash.requests, undefined)
  assert.equal(newAdminDash.assets, undefined)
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
  await call(
    newAdmin.accessToken,
    "/admins/" + employee + "/permissions",
    "PATCH",
    { permissions: "" },
    403,
  )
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
  assert.equal(payroll.documents, undefined)
  assert.equal(payroll.contacts, undefined)
  const otherDraft = await call(
    newAdmin.accessToken,
    "/drafts",
    "POST",
    { ...pay, employee: payee._id },
    201,
  )
  await call(
    newAdmin.accessToken,
    "/drafts/" + otherDraft._id,
    "PATCH",
    { decision: "Approve" },
    403,
  )
  await call(admin, "/drafts/" + otherDraft._id, "PATCH", { decision: "Discard" })
  assert.equal((await call(admin, "/dashboard")).drafts.length, 0)
  console.log("PASS payroll separation, discard and HR data restrictions")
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
  // Super admin revokes/demotes back to Employee — invalidates both portal sessions
  const demoted = await call(admin, "/admins/" + employee + "/demote", "PATCH", {})
  assert.equal(demoted.role, "Employee")
  assert.deepEqual(demoted.permissions, [])
  await call(newAdmin.accessToken, "/dashboard", "GET", undefined, 401)
  await call(dualEmp2.accessToken, "/dashboard", "GET", undefined, 401)
  await call("", "/auth/admin/login", "POST", { email: a.user.email, password }, 403)
  const restored = await call("", "/auth/employee/login", "POST", { email: a.user.email, password })
  const restoredDash = await call(restored.accessToken, "/dashboard")
  assert.ok(restoredDash.notifications.some((n) => n.message.includes("revoked")))
  assert.equal((await call(admin, "/admins")).length, 1)
  assert.ok((await call(admin, "/employees")).some((e) => e._id === employee))
  console.log("PASS RBAC permissions, super admin promote/update/demote")
} finally {
  server.close()
  if (/^ems_test_[a-f0-9]{8}$/.test(mongoose.connection.name))
    await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
}
