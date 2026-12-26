export const time = (value) =>
  value
    ? new Date(value).toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Kolkata",
      })
    : "—"
export function hours(row) {
  if (!row?.checkIn) return "0.00"
  const now = new Date()
  if (!row.checkOut && row.date !== now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }))
    return "Missing checkout"
  return Math.max(0, (new Date(row.checkOut || now) - new Date(row.checkIn)) / 3600000).toFixed(2)
}
export function officeClosure(date, settings, holidays) {
  if (holidays.some((h) => h.date === date)) return "Holiday"
  if ((settings?.weeklyOff || "0").split(",").includes(String(new Date(date).getUTCDay())))
    return "Weekly Off"
  return ""
}
export function attendanceRows(
  { employees, user, admin, attendance, today, settings, holidays },
  start,
  end,
) {
  if (!start || !end) return attendance
  const rows = attendance.filter((r) => r?.employee?._id && r.date >= start && r.date <= end)
  const taken = new Set(rows.map((r) => r.date + r.employee?._id))
  for (let day = new Date(start); day <= new Date(end); day.setUTCDate(day.getUTCDate() + 1)) {
    const date = day.toISOString().slice(0, 10)
    const status =
      officeClosure(date, settings, holidays) ||
      (date < today ? "Absent" : date === today ? "Not Checked In" : "")
    for (const employee of admin ? employees : [user]) {
      if (
        status &&
        employee.active &&
        employee.joiningDate <= date &&
        !taken.has(date + employee._id)
      )
        rows.push({ date, status, employee })
    }
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date))
}
