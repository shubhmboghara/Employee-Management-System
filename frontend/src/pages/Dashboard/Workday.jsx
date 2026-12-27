import { Link } from "react-router-dom"
import { formatDate } from "../../components/Table/Table"

export default function Workday({ tasks, requests = [], user, settings, today, month, attendance }) {
  const start = user.shiftStart || settings.startTime
  const end = user.shiftEnd || settings.endTime
  const active = tasks.filter(t => t.status !== "Completed").sort((a, b) => a.deadline.localeCompare(b.deadline))
  const latest = tasks.flatMap(t => (t.updates || []).filter(u => u.portal === "Admin" && u.note)
    .map(u => ({ ...u, title: t.title }))).sort((a, b) => b.at.localeCompare(a.at))[0]
  const shifts = month.filter(r => ["Present", "Late", "Half Day"].includes(r.status))
  const previous = new Date(Date.parse(today.slice(0, 7) + "-01") - 86400000).toISOString().slice(0, 7)
  const worked = rows => rows.filter(r => r.checkIn && r.checkOut)
    .reduce((sum, r) => sum + (Date.parse(r.checkOut) - Date.parse(r.checkIn)) / 3600000, 0)
  const previousRows = attendance.filter(r => r.date.startsWith(previous))
  const completed = tasks.length - active.length
  return (
    <section className="panel workday">
      <div className="row flex-wrap">
        <h2>My workday</h2>
        <Link to="/team">{start} – {end} IST · My team</Link>
      </div>
      <div className="workday-grid">
        <Link to="/tasks">
          <p>{active.filter(t => t.deadline < today).length} overdue · {active.length} open</p>
          <strong>{active[0]?.title || "No open tasks"}</strong>
          {active[0] && <p>Due {formatDate(active[0].deadline)}</p>}
        </Link>
        <Link to="/attendance">
          <p>Attendance this month</p>
          <strong>{shifts.length} days worked</strong>
          <p>{shifts.filter(r => r.status === "Late").length} marked late</p>
        </Link>
        <Link to="/tasks">
          <p>All assigned tasks</p>
          <strong>{completed} of {tasks.length} completed</strong>
          <progress aria-label="Completed tasks" value={completed} max={tasks.length || 1} />
        </Link>
        <Link to="/requests">
          <p>My requests</p>
          <strong>{requests.filter(r => r.status === "Pending").length} pending</strong>
          <p>{requests[0] ? requests[0].kind + " · " + requests[0].status : "Create a request"}</p>
        </Link>
      </div>
      <details className="mt-4">
        <summary className="cursor-pointer">Working hours · completed shifts</summary>
        <div className="row flex-wrap py-2">
          <p>This month to date</p><strong>{worked(month).toFixed(1)} hours</strong>
        </div>
        <div className="row flex-wrap">
          <p>Previous full month</p><strong>{worked(previousRows).toFixed(1)} hours</strong>
        </div>
      </details>
      {latest && <Link className="block mt-4 line-clamp-2" to="/tasks">
        <strong>Latest feedback · {latest.title}</strong> — {latest.note}
      </Link>}
    </section>
  )
}
