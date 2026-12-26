import "dotenv/config"
import mongoose from "mongoose"
import connectDB, { transaction } from "./src/config/db.js"
import { hashPassword } from "./src/services/auth.service.js"
import { today, shift } from "./src/utils/date.js"
import {
  User,
  Department,
  Designation,
  Attendance,
  Leave,
  LeaveBalance,
  Salary,
  Task,
  Holiday,
  Announcement,
  Settings,
  Notification,
} from "./src/models/index.js"
const demo = process.argv[2] === "demo"
const env = process.env
await connectDB()
try {
  if (demo && (env.NODE_ENV !== "development" || !mongoose.connection.name.endsWith("_demo")))
    throw Error("Demo requires development and a database ending in _demo")
  if (!env.ADMIN_EMAIL || (await User.exists({ role: "Admin" })))
    throw Error("Provide ADMIN_EMAIL and use a database without an admin")
  const password = await hashPassword(env.ADMIN_PASSWORD)
  const demoHash = demo ? await hashPassword(env.DEMO_PASSWORD) : null
  if (demo && ["Admin1234", "Demo1234", "password123"].includes(env.ADMIN_PASSWORD))
    console.warn("WARNING: Default weak ADMIN_PASSWORD detected — change it before deploying.")
  await transaction(async () => {
    await User.create({
      role: "Admin",
      isSuperAdmin: true,
      name: "Avery Shah",
      email: env.ADMIN_EMAIL,
      verified: true,
      password,
    })
    if (!demo) return
    const date = today()
    const teams = await Department.insertMany(
      ["Engineering", "Design", "Marketing", "Finance", "People"].map((name) => ({ name })),
    )
    const jobs = await Designation.insertMany(
      ["Developer", "Product Designer", "Strategist", "Accountant", "HR Associate"].map((name) => ({
        name,
      })),
    )
    const names = [
      "Mira Shah",
      "Ravi Joshi",
      "Anaya Patel",
      "Dev Mehta",
      "Pia Desai",
      "Aarav Rao",
      "Neha Sen",
      "Arjun Bose",
      "Riya Nair",
      "Kabir Roy",
      "Avni Jain",
      "Om Das",
      "Tara Singh",
      "Ira Shah",
      "Nikhil Shah",
    ]
    await Settings.create({ _id: "office", sequence: names.length })
    const holidays = [
      { title: "Republic Day", date: "2026-01-26" },
      { title: "Holi", date: "2026-03-04" },
      { title: "Independence Day", date: "2026-08-15" },
      { title: "Gandhi Jayanti", date: "2026-10-02" },
      { title: "Diwali", date: "2026-11-08" },
      { title: "Christmas Day", date: "2026-12-25" },
      { title: "New Year's Day", date: "2027-01-01" },
      { title: "Republic Day", date: "2027-01-26" },
      { title: "Holi", date: "2027-03-22" },
      { title: "Independence Day", date: "2027-08-15" },
      { title: "Gandhi Jayanti", date: "2027-10-02" },
      { title: "Diwali", date: "2027-10-29" },
      { title: "Christmas Day", date: "2027-12-25" },
    ]
    const holidayDates = new Set(holidays.map((h) => h.date))
    for (const [i, name] of names.entries()) {
      const team = i % 5
      const basicSalary = 25000 + i * 1500
      const employeeId = "EMP" + String(i + 1).padStart(3, "0")
      const user = await User.create({
        name,
        email: employeeId.toLowerCase() + "@example.test",
        employeeId,
        department: teams[team].id,
        designation: jobs[team].id,
        password: demoHash,
        verified: true,
        basicSalary,
        joiningDate: shift(date, -215 + i),
        birthDate: "1999-02-05",
        phone: String(9000000000 + i),
        gender: "Other",
        city: "Surat",
        state: "Gujarat",
        address: "Sample Street " + (i + 1),
        pin: "395001",
      })
      const employee = user.id
      await LeaveBalance.create({ employee, casual: i === 4 ? 11 : 12 })
      const logs = []
      for (let j = 0; j < 35; j++) {
        const day = shift(date, -j)
        if (
          !new Date(day).getUTCDay() ||
          holidayDates.has(day) ||
          (i + j * 2) % 9 === 0 ||
          (!j && [0, 4].includes(i))
        )
          continue
        const late = (i + j) % 5 === 0
        logs.push({
          employee,
          date: day,
          status: late ? "Late" : "Present",
          checkIn: new Date(day + (late ? "T09:50" : "T09:14") + ":00+05:30"),
          checkOut: new Date(day + "T18:05:00+05:30"),
        })
      }
      await Attendance.insertMany(logs)
      if (i < 5) {
        const isApprovedToday = i === 4 && !holidayDates.has(date)
        const start = isApprovedToday ? date : shift(date, i + 2)
        const reasons = [
          "Family function out of town",
          "Routine dental appointment",
          "Home maintenance work",
          "Personal travel",
          "Attending cousin's wedding",
        ]
        const leave = await Leave.create({
          employee,
          type: "Casual Leave",
          start,
          end: start,
          days: 1,
          reason: reasons[i],
          status: isApprovedToday ? "Approved" : "Pending",
        })
        if (isApprovedToday)
          await Attendance.create({ employee, date, status: "On Leave", leave: leave.id })
      }
      for (let j = 0; j < 6; j++) {
        const month = new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1 - j, 1))
          .toISOString()
          .slice(0, 7)
        const bonus = [4000, 0, 2500, 1200, 1900, 500][j] + i * 50
        await Salary.create({
          employee,
          employeeId,
          name,
          month,
          basicSalary,
          bonus,
          gross: basicSalary + bonus,
          net: basicSalary + bonus,
          status: j ? "Paid" : "Pending",
          paidAt: j ? new Date(month + "-28") : undefined,
        })
      }
      const taskSets = [
        [
          "Finalize Q4 API release checklist",
          "Audit login rate-limit rules",
          "Optimize attendance query indexes",
        ],
        [
          "Refresh onboarding screen illustrations",
          "Update mobile navigation spacing spec",
          "Prepare design tokens reference",
        ],
        [
          "Draft year-end campaign brief",
          "Review social analytics report",
          "Coordinate product webinar slides",
        ],
        [
          "Reconcile Q4 vendor invoices",
          "Verify payroll tax deductions sheet",
          "Prepare monthly expense summary",
        ],
        [
          "Schedule technical round interviews",
          "Update employee handbook leave policy",
          "Prepare new-hire welcome checklist",
        ],
      ]
      const title = taskSets[team][Math.floor(i / 5)]
      const createdTask = await Task.create({
        employee,
        title,
        description: "Share a brief progress update before the weekly team review.",
        deadline: shift(date, i - 2),
        priority: ["Medium", "High", "Low"][i % 3],
        status: ["Pending", "Completed", "In Progress", "Pending"][i % 4],
      })
      await Notification.create({
        employee,
        task: createdTask.id,
        category: "task",
        message: "New task • " + title,
      })
    }
    await Announcement.insertMany([
      {
        title: "Team showcase",
        message: "Join the monthly project showcase in the main hall on Friday.",
      },
      {
        title: "Learning library",
        message: "The new design and engineering books are available at reception.",
      },
    ])
    for (const h of holidays)
      await Holiday.findOneAndUpdate({ date: h.date }, { $setOnInsert: h }, { upsert: true })
  })
  console.info(demo ? "Demo seeded" : "Admin seeded")
} finally {
  await mongoose.disconnect()
}
