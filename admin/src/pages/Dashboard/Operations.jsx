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
  for (const e of employees.filter((e) => e.active)) {
    const name = e.department?.name || "Unassigned"
    if (!groups.has(name)) groups.set(name, { days: 0, late: 0, done: 0, total: 0 })
    staff.set(e._id, groups.get(name))
  }
  const month = today.slice(0, 7)
  const open = attendance.filter((r) => r.checkIn && !r.checkOut && staff.has(r.employee?._id))
  const missing = open.filter((r) => Date.now() - Date.parse(r.checkIn) >= 86400000).length
  const waiting = att
    ? attendanceRows(props, today, today).filter((r) => r.status === "Not Checked In").length
    : 0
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
    [
      work && tasks.filter((t) => t.status !== "Completed" && t.deadline < today).length,
      "Overdue tasks",
      "/tasks",
      FiAlertCircle,
      "urgent",
    ],
    [att && missing, "Missing checkouts", "/attendance", FiClock, "urgent"],
    [leave && props.pending.length, "Leave approvals", "/leaves", FiCalendar, "review"],
    [
      people && requests.filter((r) => r.status === "Pending").length,
      "Employee requests",
      "/requests",
      FiInbox,
      "review",
    ],
    [att && waiting, "Awaiting check-in", "/attendance", FiClock, "waiting"],
  ].filter(([count]) => count > 0)

  const workingNow = Math.max(0, open.length - missing)

  return (
    <section className="panel priorities" aria-label="Today's priorities">
      <div className="priorities-head">
        <h2>Today’s priorities</h2>
        {att && (
          <Link to="/attendance" className="shift-link">
            <span className="live-dot" aria-hidden="true" />
            {workingNow} working now
          </Link>
        )}
      </div>
      <div className="priority-list">
        {priorities.map(([count, label, path, Icon, tone]) => (
          <Link key={label} to={path} state={{ priority: label }} className={tone}>
            <Icon aria-hidden="true" />
            <span>{label}</span>
            <strong>{count}</strong>
          </Link>
        ))}
        {!priorities.length && (
          <p>
            <FiCheckCircle aria-hidden="true" /> All caught up — no outstanding items
          </p>
        )}
      </div>
      {(people || ((att || work) && groups.size > 0)) && (
        <div className="priority-footer">
          {(att || work) && groups.size > 0 ? (
            <details className="flex-1 min-w-[200px]">
              <summary>Department performance · this month</summary>
              <div className="priority-perf-list">
                <p className="text-[11.5px]">
                  Active staff · Days worked include half days. Tasks use deadlines this month.
                </p>
                {[...groups].map(([name, g]) => (
                  <div className="priority-perf-row" key={name}>
                    <strong>{name}</strong>
                    <div className="flex flex-wrap gap-3 text-[var(--muted)]">
                      {att && (
                        <span>
                          {g.days}d worked · {g.late} late
                        </span>
                      )}
                      {work && (
                        <span>
                          {g.done}/{g.total} tasks done
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </details>
          ) : (
            <span />
          )}
          {people && (
            <Link to="/team">
              Teams & assets <FiArrowUpRight aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
    </section>
  )
}
