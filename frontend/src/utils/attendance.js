export const time = (value) =>
  value
    ? new Date(value).toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Kolkata",
      })
    : "—"
export const hours = (row) =>
  row?.checkIn
    ? ((new Date(row.checkOut || Date.now()) - new Date(row.checkIn)) / 3600000).toFixed(2)
    : "0.00"
export function attendanceRows(
  { employees, user, admin, attendance, today, settings, holidays },
  start,
  end,
) {
  const rows = attendance.filter((r) => r.date >= start && r.date <= end)
  const taken = new Set(rows.map((r) => r.date + r.employee._id))
  const dates = new Set(holidays.map((h) => h.date))
  if (!start || !end) return rows
  for (let day = new Date(start); day <= new Date(end); day.setUTCDate(day.getUTCDate() + 1)) {
    const date = day.toISOString().slice(0, 10)
    const status = dates.has(date)
      ? "Holiday"
      : settings.weeklyOff.split(",").includes(String(day.getUTCDay()))
        ? "Weekly Off"
        : date <= today
          ? "Absent"
          : ""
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
