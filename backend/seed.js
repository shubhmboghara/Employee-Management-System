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
    for (const [i, name] of names.entries()) {
      const team = i < 10 ? i % 5 : i % 3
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
        if (!new Date(day).getUTCDay() || (i + j * 2) % 9 === 0 || (!j && [0, 4].includes(i)))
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
        const start = i === 4 ? date : shift(date, i + 2)
        const leave = await Leave.create({
          employee,
          type: "Casual Leave",
          start,
          end: start,
          days: 1,
          reason: "Personal appointment",
          status: i === 4 ? "Approved" : "Pending",
        })
        if (i === 4)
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
      const title = [
        "Review release checklist",
        "Refresh brand guidelines",
        "Prepare campaign brief",
        "Reconcile invoices",
        "Schedule interviews",
      ][team]
      await Task.create({
        employee,
        title,
        description: "Share a summary at the team review.",
        deadline: shift(date, i - 2),
        priority: ["Medium", "High", "Low"][i % 3],
        status: ["Pending", "Completed", "In Progress", "Pending"][i % 4],
      })
      await Notification.create({ employee, message: "New task • " + title })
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
    await Holiday.insertMany([
      { title: "Company foundation day", date: shift(date, 12) },
      { title: "Annual break", date: shift(date, 32) },
    ])
  })
  console.info(demo ? "Demo seeded" : "Admin seeded")
} finally {
  await mongoose.disconnect()
}
