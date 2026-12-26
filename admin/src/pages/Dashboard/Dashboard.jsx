import { useState, useEffect } from "react"
import { Link } from "react-router-dom"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  AreaChart,
  Area,
} from "recharts"
import { FiPlus, FiUsers, FiClock, FiCalendar, FiCheckSquare, FiArrowUpRight } from "react-icons/fi"
import { summary } from "../../utils/dashboard"
import { attendanceRows } from "../../utils/attendance"
import { inr, person, badge, formatDate, formatMonth, formatDateTime } from "../../components/Table/Table"
import { employeeForm } from "../Employees/Employees"
import { applyLeave } from "../Leaves/Leaves"
import { Punch } from "../Attendance/Attendance"
import { downloadSlip } from "../../api/salaryApi"
import { can } from "../../utils/rbac"
const colors = ["#7164ed", "#45bba9", "#ffaf70", "#89afff", "#d395d8", "#929bb0"]
function Clock() {
  const [date, set] = useState(new Date())
  useEffect(() => {
    const timer = setInterval(() => set(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])
  return (
    <div>
      {date.toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })}{" "}
      IST
    </div>
  )
}
function Metric({ title, value, caption, Icon, to }) {
  return (
    <Link to={to} className="panel interactive-card metric">
      <div className="row">
        {title}
        <span>
          <Icon />
        </span>
      </div>
      <strong>{value}</strong>
      <p>{caption}</p>
    </Link>
  )
}
function List({ title, to, rows, render }) {
  return (
    <section className="panel">
      <div className="row mb-3">
        <h2>{title}</h2>
        {to && (
          <Link to={to} aria-label={"View " + title}>
            <FiArrowUpRight />
          </Link>
        )}
      </div>
      {!rows.length && <p>Nothing here yet</p>}
      {rows.slice(0, 4).map((r, i) => (
        <div className="item row" key={i}>
          {render(r)}
        </div>
      ))}
    </section>
  )
}
function Breakdown({ title, data }) {
  const total = data.reduce((sum, row) => sum + row.value, 0)
  return (
    <section className="panel">
      <div className="row">
        <h2>{title}</h2>
        <p>{total} total</p>
      </div>
      {data.map(({ name, value }, index) => (
        <div className="progress-row" key={name}>
          <div className="row">
            <span>{name}</span>
            <b>{value}</b>
          </div>
          <div className="track">
            <div
              style={{
                width: (total ? (value / total) * 100 : 0) + "%",
                background:
                  title === "Task status"
                    ? [colors[2], colors[0], colors[1]][index]
                    : [colors[1], colors[2], colors[3], "#eb8793", colors[0]][index],
              }}
            />
          </div>
        </div>
      ))}
    </section>
  )
}
function Ring({ data, title }) {
  const total = data.reduce((a, b) => a + b.value, 0)
  return (
    <section className="panel">
      <h2>{title}</h2>
      <div className="distribution">
        <div className="relative">
          <PieChart width={155} height={180}>
            <Pie
              data={data.map((r, i) => ({ ...r, fill: colors[i % 6] }))}
              dataKey="value"
              innerRadius={54}
              outerRadius={75}
              paddingAngle={2}
              cornerRadius={4}
              stroke="none"
              isAnimationActive={false}
            />
          </PieChart>
          <strong>
            <span>
              {total}
              <p>People</p>
            </span>
          </strong>
        </div>
        <div className="grow min-w-32">
          {data.map((r, i) => (
            <div className="row py-1" key={i}>
              <p>
                <i style={{ background: colors[i % 6] }} />
                {r.name}
              </p>
              {r.value}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
function Trends({ weekly, monthly }) {
  const Chart = weekly ? BarChart : AreaChart
  return (
    <section className="panel">
      <div className="row flex-wrap">
        <h2>{weekly ? "Weekly attendance" : "Salary expenses"}</h2>
        <p className="legend">
          {weekly
            ? ["Present", "Leave", "Absent"].map((k, i) => (
                <span key={k}>
                  <i style={{ background: colors[i] }} />
                  {k}{" "}
                </span>
              ))
            : "Last 6 months · INR"}
        </p>
      </div>
      {monthly && (
        <Link className="payroll" to="/salary">
          {inr(monthly[5].Payroll)} <span>This month</span>
        </Link>
      )}
      <div className={weekly ? "h-52 mt-6" : "h-44 mt-3"}>
        <ResponsiveContainer width="100%" height="100%">
          <Chart data={weekly || monthly} margin={{ left: 0, right: 10, top: 8, bottom: 0 }}>
            <defs>
              <linearGradient id="salaryFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={colors[0]} stopOpacity={0.23} />
                <stop offset="100%" stopColor={colors[0]} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="var(--line)" />
            <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} tickMargin={8} />
            <YAxis
              width={weekly ? 26 : 46}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              fontSize={11}
              tickFormatter={(n) => (n >= 1000 ? Math.round(n / 1000) + "k" : n)}
            />
            <Tooltip
              formatter={(value, name) => (weekly ? [value, name] : [inr(value), name])}
              contentStyle={{ background: "var(--card)", borderRadius: 12 }}
              cursor={{ fill: "#88888822" }}
            />
            {weekly ? (
              ["Present", "Leave", "Absent"].map((key, i) => (
                <Bar
                  key={key}
                  dataKey={key}
                  fill={colors[i]}
                  stackId="attendance"
                  radius={3}
                  maxBarSize={32}
                  isAnimationActive={false}
                />
              ))
            ) : (
              <Area
                type="monotone"
                dataKey="Payroll"
                stroke={colors[0]}
                strokeWidth={2.5}
                fill="url(#salaryFill)"
                dot={{ r: 3, fill: colors[0], stroke: "var(--card)", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            )}
          </Chart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}
export default function Dashboard(props) {
  const {
    admin,
    user,
    employees = [],
    departments = [],
    today,
    edit,
    holidays,
    announcements,
    tasks,
    salary,
    balances,
    notify,
  } = props
  const { weekly, distribution, monthly, stages, pending, current } = summary(props)
  const recent = [...salary].sort((a, b) => b.month.localeCompare(a.month))[0]
  const canEmp = can(user, "employees")
  const canAtt = can(user, "attendance")
  const canLeave = can(user, "leaves")
  const canSal = can(user, "salary")
  const canTask = can(user, "tasks")
  const canNotice = can(user, "notices")
  const upcoming = (
    <List
      title="Upcoming holidays"
      to={!admin || canNotice ? "/holidays" : ""}
      rows={holidays.filter((h) => h.date >= today)}
      render={(r) => (
        <>
          {r.title}
          <p>{formatDate(r.date)}</p>
        </>
      )}
    />
  )
  const activities = [
    ...(canTask ? tasks : []),
    ...(canSal ? salary : []),
    ...(canLeave ? props.leaves : []),
    ...(canNotice ? announcements : []),
    ...(canEmp ? employees : []),
  ].sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))
  const month = admin ? [] : attendanceRows(props, today.slice(0, 7) + "-01", today)
  return (
    <>
      <section className="overview">
        <div>
          <h1>{admin ? "Workforce overview" : "Welcome back, " + user.name.split(" ")[0]}</h1>
          <Clock />
        </div>
        {admin ? (
          canEmp && (
            <button className="primary" onClick={() => employeeForm(props)}>
              <FiPlus /> Add employee
            </button>
          )
        ) : (
          <div>
            {user.employeeId} · {user.designation?.name} · {user.department?.name}
          </div>
        )}
      </section>
      {admin ? (
        <>
          <div className="metrics">
            {canEmp && (
              <Metric
                title="Employees"
                Icon={FiUsers}
                value={employees.length}
                caption={
                  employees.filter((e) => e.active).length +
                  " active · " +
                  departments.length +
                  " departments"
                }
                to="/employees"
              />
            )}
            {canAtt && (
              <Metric
                title="Present today"
                Icon={FiClock}
                value={current.Present}
                caption={
                  current.Pending
                    ? current.Pending + " not checked in · " + current.Leave + " on leave"
                    : current.Absent + " absent · " + current.Leave + " on leave"
                }
                to="/attendance"
              />
            )}
            {canLeave && (
              <Metric
                title="Leave requests"
                Icon={FiCalendar}
                value={pending.length}
                caption="Awaiting approval"
                to="/leaves"
              />
            )}
            {canTask && (
              <Metric
                title="Pending tasks"
                Icon={FiCheckSquare}
                value={stages[0].value}
                caption={stages[2].value + " completed"}
                to="/tasks"
              />
            )}
          </div>
          {(canAtt || canEmp || can(user, "directory")) && (
            <div className="charts">
              {canAtt && <Trends weekly={weekly} />}
              {(canEmp || can(user, "directory")) && (
                <Ring title="Team distribution" data={distribution} />
              )}
            </div>
          )}
          {(canSal || canTask) && (
            <div className="charts">
              {canSal && <Trends monthly={monthly} />}
              {canTask && <Breakdown title="Task status" data={stages} />}
            </div>
          )}
          <div className="pairs">
            {canEmp && (
              <List
                title="Recent employees"
                to="/employees"
                rows={employees}
                render={(r) => (
                  <>
                    {person(r)}
                    <p>{r.department?.name}</p>
                  </>
                )}
              />
            )}
            {canLeave && (
              <List
                title="Pending leave requests"
                to="/leaves"
                rows={pending}
                render={(r) => (
                  <>
                    {person(r.employee)}
                    <p>
                      {r.type} · {r.days}d
                    </p>
                  </>
                )}
              />
            )}
            {upcoming}
            {activities.length > 0 && (
              <List
                title="Recent activity"
                to={
                  activities[0].deadline
                    ? "/tasks"
                    : activities[0].type
                      ? "/leaves"
                      : activities[0].month
                        ? "/salary"
                        : activities[0].employeeId
                          ? "/employees"
                          : canNotice
                            ? "/announcements"
                            : "/"
                }
                rows={activities}
                render={(r) => (
                  <Link
                    to={
                      r.deadline
                        ? "/tasks"
                        : r.type
                          ? "/leaves"
                          : r.month
                            ? "/salary"
                            : r.employeeId
                              ? "/employees"
                              : "/announcements"
                    }
                    className="w-full justify-between"
                  >
                    <span className="text-left">
                      {r.title ||
                        (r.type
                          ? r.type + (r.employee?.name ? " · " + r.employee.name : "")
                          : (r.month ? "Salary · " + formatMonth(r.month) + " · " : "Employee · ") +
                            r.name)}
                      <p>{formatDateTime(r.updatedAt || r.createdAt)}</p>
                    </span>
                    <p>{r.status || (r.employeeId ? "Updated" : "Published")}</p>
                  </Link>
                )}
              />
            )}
          </div>
        </>
      ) : (
        <>
          <div className="tools">
            <button className="primary" onClick={() => applyLeave(edit, balances, today)}>
              Apply leave
            </button>
            <Link to="/attendance">View attendance</Link>
            <Link to="/tasks">View tasks</Link>
            {recent && (
              <button onClick={() => downloadSlip(recent, notify)}>Download salary slip</button>
            )}
          </div>
          <div className="pairs">
            <section className="panel">
              <Punch {...props} />
            </section>
            <section className="panel">
              <h2>Leave balance</h2>
              <div className="balance">
                {["casual", "sick", "paid"].map((key) => (
                  <div key={key}>
                    <strong>{balances[0]?.[key] ?? 0}</strong>
                    <p>{key}</p>
                  </div>
                ))}
              </div>
            </section>
            <Breakdown
              title="Attendance this month"
              data={["Present", "Late", "Half Day", "Absent", "On Leave"].map((name) => ({
                name,
                value: month.filter((row) => row.status === name).length,
              }))}
            />
            <List
              title={"My tasks · " + stages[0].value + " pending"}
              to="/tasks"
              rows={tasks}
              render={(r) => (
                <>
                  {r.title}
                  {badge(r.status)}
                </>
              )}
            />
            <List
              title="Recent salary"
              to="/salary"
              rows={salary}
              render={(r) => (
                <>
                  {formatMonth(r.month)} · {inr(r.net)}
                  {badge(r.status)}
                </>
              )}
            />
            {upcoming}
            <List
              title="Announcements"
              to="/announcements"
              rows={announcements}
              render={(r) => <Link to="/announcements">{r.title}</Link>}
            />
          </div>
        </>
      )}
    </>
  )
}
