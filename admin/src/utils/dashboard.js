import { attendanceRows } from "./attendance"
export const previous = (today, n) =>
  new Date(Date.parse(today) - n * 86400000).toISOString().slice(0, 10)
export const monthAt = (today, n) =>
  new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1 - n, 1)).toISOString().slice(0, 7)
export function summary(props) {
  const { today, employees = [], departments = [], salary, tasks, leaves, settings } = props
  const offDays = (settings?.weeklyOff || "0").split(",")
  const week = attendanceRows(props, previous(today, 6), today)
  const daily = (date) => {
    const rows = week.filter((r) => r.date === date)
    const parsed = new Date(date + "T00:00:00Z")
    const dayName = parsed.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })
    const fullDate = parsed.toLocaleDateString("en-GB", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    })
    const isOff = offDays.includes(String(parsed.getUTCDay()))
    return {
      date,
      fullDate,
      isOff,
      name: isOff ? dayName + " (Off)" : dayName,
      Present: rows.filter((r) => ["Present", "Late", "Half Day"].includes(r.status)).length,
      Absent: rows.filter((r) => r.status === "Absent").length,
      Leave: rows.filter((r) => r.status === "On Leave").length,
      Pending: rows.filter((r) => r.status === "Not Checked In").length,
    }
  }
  const weekly = Array.from({ length: 7 }, (_, i) => daily(previous(today, 6 - i)))
  const distribution = departments.map((d) => ({
    departmentId: d._id,
    name: d.name,
    value: employees.filter((e) => e.department?._id === d._id).length,
  }))
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const month = monthAt(today, 5 - i)
    const parsed = new Date(month + "-01T00:00:00Z")
    return {
      month,
      fullMonth: parsed.toLocaleDateString("en-GB", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
      name: parsed.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }),
      Payroll: salary.filter((r) => r.month === month).reduce((sum, r) => sum + r.net, 0),
    }
  })
  const stages = ["Pending", "In Progress", "Completed"].map((name) => ({
    name,
    value: tasks.filter((t) => t.status === name).length,
  }))
  const pending = leaves.filter((l) => l.status === "Pending")
  return { weekly, distribution, monthly, stages, pending, current: weekly[6] }
}
