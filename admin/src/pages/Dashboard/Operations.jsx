import { FiArrowUpRight, FiCheckCircle, FiClock, FiInbox, FiAlertCircle, FiCalendar } from "react-icons/fi"
import { Link } from "react-router-dom"
import { can } from "../../utils/rbac"
import { attendanceRows } from "../../utils/attendance"

export default function Operations(props) {
  const { today, user, tasks, requests = [], employees, attendance } = props
  const att = can(user, "attendance")
  const work = can(user, "tasks")
  const people = can(user, "employees")
  const leave = can(user, "leaves")
  if (!att && !work && !people && !leave) return null
  const groups = new Map()
  const staff = new Map()
  for (const e of employees.filter(e => e.active)) {
    const name = e.department?.name || "Unassigned"
    if (!groups.has(name)) groups.set(name, { days: 0, late: 0, done: 0, total: 0 })
    staff.set(e._id, groups.get(name))
  }
  const month = today.slice(0, 7)
  const open = attendance.filter(r => r.checkIn && !r.checkOut && staff.has(r.employee?._id))
  const missing = open.filter(r => Date.now() - Date.parse(r.checkIn) >= 86400000).length
  const waiting = att ? attendanceRows(props, today, today).filter(r => r.status === "Not Checked In").length : 0
  for (const row of attendance) {
    const group = staff.get(row.employee?._id)
    if (!group || !row.date.startsWith(month) || row.date > today) continue
    if (["Present", "Late", "Half Day"].includes(row.status)) group.days++
    if (row.status === "Late") group.late++
  }
  for (const task of tasks) {
    const group = staff.get(task.employee?._id)
    if (!group || !task.deadline.startsWith(month)) continue
    group.total++
    if (task.status === "Completed") group.done++
  }
  const priorities = [
    [work && tasks.filter(t => t.status !== "Completed" && t.deadline < today).length, "Overdue tasks", "/tasks", FiAlertCircle, "urgent"],
    [att && missing, "Missing checkouts", "/attendance", FiClock, "urgent"],
    [leave && props.pending.length, "Leave approvals", "/leaves", FiCalendar, "review"],
    [people && requests.filter(r => r.status === "Pending").length, "Employee requests", "/requests", FiInbox, "review"],
    [att && waiting, "Awaiting check-in", "/attendance", FiClock, "waiting"],
  ].filter(([count]) => count > 0)
  return (
    <section className="panel priorities">
      <div className="row flex-wrap">
        <h2>Today’s priorities</h2>
        {att && <Link to="/attendance" className="shift-link">
          <FiClock />{open.length - missing} working now
        </Link>}
      </div>
      <div className="priority-list">
        {priorities.map(([count, label, path, Icon, tone]) => (
          <Link key={label} to={path} state={{ priority: label }} className={tone}>
            <Icon aria-hidden="true" />
            <span>{label}</span>
            <strong>{count}</strong>
            <FiArrowUpRight aria-hidden="true" />
          </Link>
        ))}
        {!priorities.length && <p><FiCheckCircle />No outstanding items</p>}
      </div>
      <div className="priority-footer">
        {people && <Link to="/team">Teams & assets <FiArrowUpRight /></Link>}
        {(att || work) && groups.size > 0 && <details>
          <summary className="cursor-pointer">Department performance · this month</summary>
          <p className="my-3">Active staff · Days worked include half days. Task counts use deadlines this month.</p>
          {[...groups].map(([name, g]) => (
            <div className="row flex-wrap py-2" key={name}>
              <strong>{name}</strong>
              {att && <p>{g.days} days worked · {g.late} marked late</p>}
              {work && <p>{g.done} of {g.total} tasks completed</p>}
            </div>
          ))}
        </details>}
      </div>
    </section>
  )
}
