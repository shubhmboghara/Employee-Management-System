import { attendanceColors } from "../../config/attendanceColors"
import { Link } from "react-router-dom"
import { FiArrowUpRight, FiCheckSquare, FiClock, FiInbox, FiPieChart, FiSun } from "react-icons/fi"
import { badge, formatDate, formatMonth } from "../../components/Table/Table"
import { Punch } from "../Attendance/Attendance"

const statuses = ["Present", "Late", "Half Day", "Absent", "On Leave"]
  .map(status => [status, attendanceColors[status]])

function worked(rows) {
  const ms = rows.reduce((sum, r) => r.checkIn && r.checkOut
    ? sum + Date.parse(r.checkOut) - Date.parse(r.checkIn) : sum, 0)
  return (ms / 3600000).toFixed(1)
}

function AttendanceSummary({ month, today, onSelect, attendance }) {
  const previous = new Date(Date.parse(today.slice(0, 7) + "-01") - 86400000).toISOString().slice(0, 7)
  const data = statuses.map(([name, color]) => ({
    name, color, count: month.filter(r => r.status === name).length,
  }))
  const total = data.reduce((sum, r) => sum + r.count, 0)
  const days = data.slice(0, 3).reduce((sum, r) => sum + r.count, 0)
  let offset = 0
  const segments = data.filter(r => r.count).map(r => {
    const start = offset
    offset += r.count / total * 100
    return r.color + " " + start + "% " + offset + "%"
  })
  return (
    <section className="panel desk-attendance">
      <h2><Link to="/attendance"><FiPieChart />Attendance<FiArrowUpRight /></Link></h2>
      <p>{formatMonth(today.slice(0, 7))} · Select a status to view dates</p>
      <div className="desk-chart">
        <div className="desk-donut" style={{ background: total ? "conic-gradient(" + segments.join(",") + ")" : "var(--line)" }}>
          <div><strong>{days}</strong><p>{days === 1 ? "Day worked" : "Days worked"}</p></div>
        </div>
        <div>
          {data.map(r => (
            <button key={r.name} onClick={() => onSelect(r)}>
              <span style={{ background: r.color }} />{r.name}
              <strong>{r.count}</strong>
              <small>{total ? Math.round(r.count / total * 100) + "%" : "—"}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="desk-hours">
        <div><p>Hours this month</p><strong>{worked(month)} h</strong></div>
        <div><p>Last month</p><strong>{worked(attendance.filter(r => r.date.startsWith(previous)))} h</strong></div>
      </div>
      <p>Completed shifts only</p>
    </section>
  )
}

export default function Workday(props) {
  const { tasks, requests = [], user, settings, today, balances } = props
  const start = user.shiftStart || settings.startTime
  const end = user.shiftEnd || settings.endTime
  const active = tasks.filter(t => t.status !== "Completed").sort((a, b) => a.deadline.localeCompare(b.deadline))
  const latest = tasks.flatMap(t => (t.updates || []).filter(u => u.portal === "Admin" && u.note)
    .map(u => ({ ...u, taskId: t._id, title: t.title }))).sort((a, b) => b.at.localeCompare(a.at))[0]
  const completed = tasks.length - active.length
  const overdue = active.filter(t => t.deadline < today).length
  return (
    <div className="desk-grid">
      <section className="panel desk-shift">
        <h2><Link to="/attendance"><FiClock />Today’s shift<FiArrowUpRight /></Link></h2>
        <Punch {...props} />
        <Link className="desk-role" to="/team">
          {start} – {end} IST · {user.designation?.name} · {user.department?.name} · {user.employeeId}
        </Link>
      </section>
      <section className="panel desk-leave">
        <h2><Link to="/leaves"><FiSun />Available leave<FiArrowUpRight /></Link></h2>
        <div className="desk-balances">
          {["Casual", "Sick", "Paid"].map(label => (
            <div key={label}><strong>{balances[0]?.[label.toLowerCase()] ?? "—"}</strong>
              <p>{label} days</p>
            </div>
          ))}
        </div>
      </section>
      <AttendanceSummary {...props} />
      <div className="desk-stack">
        <section className="panel desk-tasks">
          <h2><Link to="/tasks"><FiCheckSquare />My tasks<FiArrowUpRight /></Link></h2>
          <div className="row flex-wrap">
            <p>{completed} of {tasks.length} completed</p>
            <p>{active.length} open · {overdue} overdue</p>
          </div>
          <progress value={completed} max={tasks.length || 1} aria-label="Completed tasks" />
          {active.slice(0, 3).map(task => (
            <Link key={task._id} className="desk-line" to="/tasks" state={{ taskId: task._id }}>
              <div><strong>{task.title}</strong><p>Due {formatDate(task.deadline)} · {task.priority} priority</p></div>
              {badge(task.deadline < today ? "Overdue" : task.status)}
            </Link>
          ))}
          {!active.length && <p>{tasks.length ? "All assigned tasks completed." : "No tasks assigned yet."}</p>}
          {latest && <Link className="block mt-3 line-clamp-2" to="/tasks" state={{ taskId: latest.taskId }}>
            <strong>Feedback · {latest.title}</strong> — {latest.note}
          </Link>}
        </section>
        <section className="panel">
          <h2><Link to="/requests"><FiInbox />My requests<FiArrowUpRight /></Link></h2>
          <div className="desk-line">
            <strong>{requests.filter(r => r.status === "Pending").length} pending</strong>
            {requests[0] ? <p>{requests[0].kind} · {requests[0].status}</p> : <Link to="/requests">View requests</Link>}
          </div>
        </section>
      </div>
    </div>
  )
}
