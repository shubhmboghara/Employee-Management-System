import { attendanceRows, hours, time } from "./attendance.js"
export function reportRows(data, type, from, to, department, employee, query) {
  const people = data.employees.filter(
    (e) => (!department || e.department._id === department) && (!employee || e._id === employee),
  )
  const byId = new Map(people.map((e) => [e._id, e]))
  const range = (start, end = start) => start <= to && end >= from
  const rows =
    type === "attendance"
      ? attendanceRows({ ...data, admin: true, employees: people }, from, to)
      : type === "departments"
        ? people
        : data[type]
  const output = []
  for (const row of rows) {
    const e = byId.get(row.employee?._id || row._id)
    if (!e) continue
    const info = { employeeId: e.employeeId, name: e.name, department: e.department.name }
    if (type === "employees" || type === "departments") {
      if (range(e.joiningDate))
        output.push({
          ...info,
          designation: e.designation.name,
          joiningDate: e.joiningDate,
          status: e.active ? "Active" : "Inactive",
        })
    } else if (type === "attendance")
      output.push({
        ...info,
        date: row.date,
        status: row.status,
        in: time(row.checkIn),
        out: time(row.checkOut),
        hours: hours(row),
      })
    else if (type === "salary" && row.month >= from.slice(0, 7) && row.month <= to.slice(0, 7))
      output.push({
        ...info,
        month: row.month,
        gross: row.gross,
        deductions: row.deductions,
        net: row.net,
        status: row.status,
      })
    else if (type === "leaves" && range(row.start, row.end))
      output.push({
        ...info,
        type: row.type,
        start: row.start,
        end: row.end,
        days: row.days,
        status: row.status,
      })
    else if (type === "tasks" && range(row.deadline))
      output.push({
        ...info,
        title: row.title,
        priority: row.priority,
        deadline: row.deadline,
        status: row.status,
      })
  }
  const q = String(query || "").trim().toLowerCase()
  const matched = q
    ? output.filter((r) => Object.values(r).join(" ").toLowerCase().includes(q))
    : output
  if (type !== "departments") return matched
  return [...new Set(matched.map((r) => r.department))].map((name) => ({
    department: name,
    employees: matched.filter((r) => r.department === name).length,
    active: matched.filter((r) => r.department === name && r.status === "Active").length,
  }))
}
const csvHeader = (key) =>
  key === "employeeId"
    ? "Employee ID"
    : key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())
export function exportCsv(type, rows) {
  if (!rows.length) return
  const escape = (value) =>
    '"' +
    String(value ?? "")
      .replace(/^([\s]*[=+@|\-\t\r])/, "'$1")
      .replaceAll('"', '""') +
    '"'
  const csv = [Object.keys(rows[0]).map(csvHeader), ...rows.map(Object.values)]
    .map((row) => row.map(escape).join(","))
    .join("\r\n")
  const link = document.createElement("a")
  link.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }))
  link.download = type + ".csv"
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
