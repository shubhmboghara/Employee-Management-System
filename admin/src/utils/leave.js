import { officeClosure } from "./attendance.js"

export function leaveEstimate({ start, end, type }, { settings, holidays, balances, leaves, today }) {
  if (!start || !end) return {}
  if (start < today) return { error: "Start date cannot be in the past" }
  const span = (Date.parse(end) - Date.parse(start)) / 86400000 + 1
  if (!Number.isInteger(span) || span < 1) return { error: "Check the date range" }
  if (span > 366) return { error: "Maximum 366 days per request" }
  if (leaves.some((row) => ["Pending", "Approved"].includes(row.status) &&
    row.start <= end && row.end >= start))
    return { error: "These dates overlap another pending or approved request." }

  let working = 0
  for (let i = 0; i < span; i++) {
    const date = new Date(Date.parse(start) + i * 86400000).toISOString().slice(0, 10)
    if (!officeClosure(date, settings, holidays)) working++
  }
  if (!working) return { error: "Select at least one working day." }
  const days = settings.leavePolicy === "Working days" ? working : span
  const available = balances[0]?.[type?.split(" ")[0].toLowerCase()]
  return { days, excluded: span - days, available }
}
