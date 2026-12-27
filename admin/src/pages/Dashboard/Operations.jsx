import { Link } from "react-router-dom"
import { can } from "../../utils/rbac"
import { attendanceRows } from "../../utils/attendance"

export default function Operations(props) {
  const { today, user, tasks, requests = [], employees, attendance } = props
  const att = can(user, "attendance")
  const work = can(user, "tasks")
  const people = can(user, "employees")
  if (!att && !work && !people) return null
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
  return (
    <section className="panel workday">
      <div className="row flex-wrap"><h2>Today’s priorities</h2>
        {people && <Link to="/team">Teams & assets</Link>}
      </div>
      <div className="workday-grid">
        {att && <>
          <Link to="/attendance"><p>Open shifts</p><strong>{open.length - missing} working</strong></Link>
          <Link to="/attendance"><p>{missing} missing checkout</p><strong>{waiting} awaiting check-in</strong></Link>
        </>}
        {work && <Link to="/tasks"><p>Task follow-up</p>
          <strong>{tasks.filter(t => t.status !== "Completed" && t.deadline < today).length} overdue</strong>
        </Link>}
        {people && <Link to="/requests"><p>Employee requests</p>
          <strong>{requests.filter(r => r.status === "Pending").length} pending</strong>
        </Link>}
      </div>
      {(att || work) && groups.size > 0 && <details className="mt-4">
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
    </section>
  )
}
