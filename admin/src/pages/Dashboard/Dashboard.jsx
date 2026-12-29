import Operations from "./Operations"
import { useState, useEffect, useRef } from "react"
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
import {
  FiPlus,
  FiUsers,
  FiClock,
  FiCalendar,
  FiCheckSquare,
  FiArrowUpRight,
  FiBarChart2,
} from "react-icons/fi"
import { summary } from "../../utils/dashboard"
import { attendanceRows, time, hours } from "../../utils/attendance"
import {
  inr,
  person,
  badge,
  formatDate,
  formatMonth,
  formatDateTime,
} from "../../components/Table/Table"
import { employeeForm } from "../Employees/Employees"
import { applyLeave } from "../Leaves/Leaves"
import { Punch } from "../Attendance/Attendance"
import { downloadSlip } from "../../api/salaryApi"
import { can } from "../../utils/rbac"

// Synchronized semantic colors matching /attendance calendar & badges
const colors = ["#5b46d9", "#117a5f", "#b8620a", "#3570c4", "#7c3aed", "#646c80"]
const attendanceColors = {
  Present: "#117a5f",
  Leave: "#5b46d9",
  Absent: "#c4314c",
  Pending: "#646c80",
}

function useChartDetails(onSelect) {
  const container = useRef(null)
  const [tip, setTip] = useState(null)
  const close = () => setTip(null)
  function show(item, event) {
    if (!item || !container.current || !Number.isFinite(event?.clientY)) return
    const rect = container.current.getBoundingClientRect()
    const above = event.clientY > window.innerHeight / 2
    const x = Math.min(Math.max(event.clientX, 120), window.innerWidth - 120)
    setTip((prev) =>
      prev?.item.name === item.name
        ? prev
        : {
            item,
            style: {
              left: x - rect.left,
              ...(above
                ? { bottom: rect.bottom - event.clientY + 6 }
                : { top: event.clientY - rect.top + 6 }),
            },
          },
    )
  }
  function render(content) {
    if (!tip) return null
    return (
      <button
        type="button"
        className="chart-tooltip absolute z-40 -translate-x-1/2 text-left"
        style={tip.style}
        disabled={!onSelect}
        onClick={() => {
          close()
          onSelect?.(tip.item)
        }}
      >
        {content(tip.item)}
        {onSelect && <span className="chart-tooltip-hint block">View details →</span>}
      </button>
    )
  }
  return {
    show,
    render,
    containerProps: {
      ref: container,
      onMouseLeave: close,
      onKeyDown: (event) => {
        if (event.key === "Escape") close()
      },
    },
    select: (item) => {
      close()
      onSelect?.(item)
    },
  }
}

function ChartTooltip({ row, weekly }) {
  const items = weekly
    ? ["Present", "Leave", "Absent", "Pending"]
        .filter((key) => key !== "Pending" || row[key] > 0)
        .map((key) => ({
          key,
          label: key === "Pending" ? "Not checked in" : key,
          value: row[key] ?? 0,
          color: attendanceColors[key] || "#646c80",
        }))
    : [
        {
          key: "Payroll",
          label: "Net payroll",
          value: inr(row.Payroll ?? 0),
          color: colors[0],
        },
      ]
  return (
    <>
      <span className="chart-tooltip-title block">
        {weekly ? row.fullDate || row.name : row.fullMonth || row.name}
      </span>
      {items.map((item) => (
        <span className="chart-tooltip-row" key={item.key}>
          <span className="chart-tooltip-label">
            <span className="chart-tooltip-dot" style={{ background: item.color }} />
            {item.label}
          </span>
          <span className="chart-tooltip-val">{item.value}</span>
        </span>
      ))}
    </>
  )
}

function PieTooltip({ item, total }) {
  const pct = total ? Math.round((item.value / total) * 100) : 0
  return (
    <>
      <span className="chart-tooltip-title block">{item.name}</span>
      <span className="chart-tooltip-row">
        <span className="chart-tooltip-label">
          <span className="chart-tooltip-dot" style={{ background: item.fill || colors[0] }} />
          Employees
        </span>
        <span className="chart-tooltip-val">
          {item.value} ({pct}%)
        </span>
      </span>
    </>
  )
}

function Clock() {
  const [date, set] = useState(new Date())
  useEffect(() => {
    const timer = setInterval(() => set(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])
  return (
    <p>
      {date.toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })}{" "}
      IST
    </p>
  )
}

function Metric({ title, value, caption, Icon, to }) {
  return (
    <Link to={to} className="metric interactive-card">
      <div className="row">
        {title}
        <span>
          <Icon aria-hidden="true" />
        </span>
      </div>
      <strong>{value}</strong>
      <p>{caption}</p>
    </Link>
  )
}

function Breakdown({ title, data, onSelect }) {
  const total = data.reduce((sum, row) => sum + row.value, 0)
  const taskColors = ["#b8620a", "#5b46d9", "#117a5f"]
  const attColors = ["#117a5f", "#b8620a", "#3570c4", "#c4314c", "#5b46d9"]
  return (
    <section className="panel flex flex-col justify-between">
      <div className="row">
        <div>
          <h2>{title}</h2>
          {onSelect && <p className="chart-hint">Select a status to inspect tasks</p>}
        </div>
        <span className="text-xs font-medium text-[var(--muted)] tabular-nums">{total} total</span>
      </div>
      <div className="my-auto pt-2">
        {data.map(({ name, value }, index) => {
          const pct = total ? Math.round((value / total) * 100) : 0
          const barColor =
            title === "Task status" ? taskColors[index] : attColors[index]
          const inner = (
            <>
              <div className="row">
                <span>{name}</span>
                <span>
                  <b>{value}</b>
                  <span className="progress-pct">{pct}%</span>
                </span>
              </div>
              <div className="track">
                <div
                  style={{
                    width: (total ? (value / total) * 100 : 0) + "%",
                    background: barColor,
                  }}
                />
              </div>
            </>
          )
          return onSelect ? (
            <button
              type="button"
              className="progress-btn"
              key={name}
              onClick={() => onSelect({ name, value, pct })}
            >
              {inner}
            </button>
          ) : (
            <div className="progress-row" key={name}>
              {inner}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Ring({ data, title, onSelect }) {
  const total = data.reduce((a, b) => a + b.value, 0)
  const details = useChartDetails(onSelect)
  const chartData = data.map((r, i) => ({ ...r, fill: colors[i % 6] }))
  return (
    <section className="panel chart-panel flex flex-col">
      <div className="row">
        <div>
          <h2>{title}</h2>
          {onSelect && <p className="chart-hint">Click a department for members</p>}
        </div>
      </div>
      <div className="distribution my-auto">
        <div className="relative" {...details.containerProps} style={{ width: 158, height: 158 }}>
          <PieChart width={158} height={158}>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              innerRadius={50}
              outerRadius={70}
              paddingAngle={2}
              cornerRadius={3}
              stroke="none"
              isAnimationActive={false}
              style={{ cursor: onSelect ? "pointer" : "default" }}
              onMouseEnter={(_, index, event) => details.show(chartData[index], event)}
              onClick={(_, index) => details.select(chartData[index])}
            />
          </PieChart>
          {details.render((item) => <PieTooltip item={item} total={total} />)}
          <strong>
            <span>
              {total}
              <p>People</p>
            </span>
          </strong>
        </div>
        <div className="grow min-w-36">
          {chartData.map((r, i) => {
            const pct = total ? Math.round((r.value / total) * 100) : 0
            return (
              <button
                type="button"
                className="chart-legend-btn"
                key={r.departmentId || i}
                onClick={() => onSelect?.(r)}
              >
                <p>
                  <i aria-hidden="true" style={{ background: r.fill }} />
                  {r.name}
                </p>
                <span className="chart-legend-meta">
                  <span>{pct}%</span>
                  {r.value}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function Trends({ weekly, monthly, onSelect }) {
  const Chart = weekly ? BarChart : AreaChart
  const data = weekly || monthly
  const details = useChartDetails(onSelect)
  const chartItem = (state) => {
    if (!state) return
    const idx = Number(state.activeTooltipIndex ?? state.activeIndex)
    return (
      (Number.isInteger(idx) && idx >= 0 && idx < data.length ? data[idx] : null) ||
      data.find((d) => d.name === state.activeLabel)
    )
  }
  return (
    <section className="panel chart-panel flex flex-col">
      <div className="row flex-wrap">
        <div>
          <h2>{weekly ? "Weekly attendance" : "Salary expenses"}</h2>
          {onSelect && (
            <p className="chart-hint">
              {weekly ? "Click any day to inspect attendance" : "Last 6 months · INR"}
            </p>
          )}
        </div>
        {weekly ? (
          <p className="legend">
            {["Present", "Leave", "Absent"].map((k) => (
              <span key={k}>
                <i aria-hidden="true" style={{ background: attendanceColors[k] }} />
                {k}
              </span>
            ))}
          </p>
        ) : (
          monthly && (
            <Link className="payroll" to="/salary">
              {inr(monthly[5].Payroll)} <span>this month</span>
            </Link>
          )
        )}
      </div>
      <div {...details.containerProps} className={weekly ? "relative h-48 mt-3" : "relative h-44 mt-3"}>
        <ResponsiveContainer width="100%" height="100%">
          <Chart
            data={data}
            margin={{ left: 0, right: 8, top: 8, bottom: 0 }}
            onMouseMove={(state, event) => details.show(chartItem(state), event)}
            onClick={(state) => {
              const item = chartItem(state)
              if (item) details.select(item)
            }}
            style={{ cursor: onSelect ? "pointer" : "default" }}
          >
            <defs>
              <linearGradient id="salaryFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={colors[0]} stopOpacity={0.16} />
                <stop offset="100%" stopColor={colors[0]} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--line)" />
            <XAxis hide={Boolean(onSelect)}
              dataKey="name"
              tickFormatter={(name) => name.split(" ")[0]}
              tickLine={false}
              axisLine={false}
              fontSize={12}
              tickMargin={6}
              stroke="var(--muted)"
            />
            <YAxis
              width={weekly ? 26 : 48}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              fontSize={12}
              stroke="var(--muted)"
              tickFormatter={(n) => (n >= 1000 ? Math.round(n / 1000) + "k" : n)}
            />
            <Tooltip
              content={() => null}
              cursor={
                weekly
                  ? { fill: "rgba(91, 70, 217, 0.06)", radius: 4 }
                  : { stroke: colors[0], strokeWidth: 1, strokeDasharray: "3 3" }
              }
            />
            {weekly ? (
              ["Present", "Leave", "Absent"].map((key) => (
                <Bar
                  key={key}
                  dataKey={key}
                  fill={attendanceColors[key]}
                  stackId="attendance"
                  radius={2}
                  maxBarSize={28}
                  isAnimationActive={false}
                />
              ))
            ) : (
              <Area
                type="monotone"
                dataKey="Payroll"
                stroke={colors[0]}
                strokeWidth={2}
                fill="url(#salaryFill)"
                dot={{ r: 3, fill: colors[0], stroke: "var(--card)", strokeWidth: 2 }}
                activeDot={{ r: 5, fill: colors[0], stroke: "#fff", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            )}
          </Chart>
        </ResponsiveContainer>
        {details.render((row) => <ChartTooltip row={row} weekly={weekly} />)}
      </div>
      {onSelect && (
        <div className={weekly ? "chart-chips weekdays" : "chart-chips months"}>
          {data.map((item) => (
            <button
              type="button"
              key={item.date || item.month || item.name}
              className="chart-chip"
              aria-label={item.fullDate || item.fullMonth || item.name}
              onClick={() => onSelect(item)}
            >
              {item.name.split(" ")[0]}
              {item.isOff && <small>Off</small>}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

function List({ title, to, linkText = "View all", rows, emptyText = "Nothing here yet", render }) {
  return (
    <section className="panel dash-card">
      <div className="row">
        <h2>{title}</h2>
        {to && (
          <Link to={to}>
            {linkText} <FiArrowUpRight aria-hidden="true" />
          </Link>
        )}
      </div>
      {!rows.length ? (
        <p className="dash-empty">{emptyText}</p>
      ) : (
        rows.slice(0, 4).map((r, i) => (
          <div className="item row" key={r._id || i}>
            {render(r)}
          </div>
        ))
      )}
    </section>
  )
}

const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`

export default function Dashboard(props) {
  const {
    admin,
    user,
    employees = [],
    departments = [],
    requests = [],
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
  const canReports = can(user, "reports")

  const upcomingRows = holidays.filter((h) => h.date >= today)
  const upcoming = (
    <List
      title="Upcoming holidays"
      to={!admin || canNotice ? "/holidays" : ""}
      linkText="Calendar"
      rows={upcomingRows}
      emptyText="No upcoming holidays"
      render={(r) => {
        const d = new Date(r.date + "T00:00:00Z")
        return (
          <div className="flex items-center gap-3 w-full">
            <div className="dash-holiday-tile" aria-hidden="true">
              <span>{d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}</span>
              <strong>{r.date.slice(-2)}</strong>
            </div>
            <div className="min-w-0">
              <div className="item-title truncate">{r.title}</div>
              <div className="item-sub">{formatDate(r.date)}</div>
            </div>
          </div>
        )
      }}
    />
  )

  const pendingApprovals = [
    ...(canLeave
      ? pending.map((r) => ({
          _id: "lv-" + r._id,
          to: "/leaves",
          title: r.employee?.name || "Employee",
          sub: `${r.type} · ${r.days}d · ${formatDate(r.start)}`,
          tag: "Leave",
        }))
      : []),
    ...(canEmp
      ? requests
          .filter((r) => r.status === "Pending")
          .map((r) => ({
            _id: "rq-" + r._id,
            to: "/requests",
            title: r.employee?.name || "Employee",
            sub: `${r.kind} · ${formatDate(r.date)}`,
            tag: "Request",
          }))
      : []),
  ]

  const activities = [
    ...(canTask ? tasks : []),
    ...(canSal ? salary : []),
    ...(canLeave ? props.leaves : []),
    ...(canNotice ? announcements : []),
    ...(canEmp ? employees : []),
  ].sort((a, b) => (b.updatedAt || b.createdAt || "").localeCompare(a.updatedAt || a.createdAt || ""))

  const month = admin ? [] : attendanceRows(props, today.slice(0, 7) + "-01", today)

  const openDay = (day) => {
    if (!day?.date) return
    const rows = attendanceRows(props, day.date, day.date).sort((a, b) =>
      (a.employee?.name || "").localeCompare(b.employee?.name || ""),
    )
    edit({
      title: "Attendance · " + (day.fullDate || formatDate(day.date)),
      content: (
        <>
          <div className="detail-summary">
            <div className="detail-stat">
              <span>Present</span>
              <strong>{day.Present ?? 0}</strong>
            </div>
            <div className="detail-stat">
              <span>On leave</span>
              <strong>{day.Leave ?? 0}</strong>
            </div>
            <div className="detail-stat">
              <span>Absent</span>
              <strong>{day.Absent ?? 0}</strong>
            </div>
            {(day.Pending ?? 0) > 0 && (
              <div className="detail-stat">
                <span>Not in</span>
                <strong>{day.Pending}</strong>
              </div>
            )}
          </div>
          <div className="detail-list">
            {!rows.length && <p>No attendance records for this date.</p>}
            {rows.map((r, i) => (
              <div className="detail-row" key={r._id || (r.employee?._id || "") + i}>
                {person(r.employee)}
                <div className="detail-row-meta">
                  {badge(r.status)}
                  {r.checkIn && (
                    <p>
                      {time(r.checkIn)} – {r.checkOut ? time(r.checkOut) : "Open"}
                      {hours(r) === "Missing checkout"
                        ? " · Missing checkout"
                        : " · " + hours(r) + "h"}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="detail-footer">
            <p>{plural(rows.length, "record")}</p>
            <Link to="/attendance" className="btn-outline" onClick={() => edit(null)}>
              Open attendance <FiArrowUpRight aria-hidden="true" />
            </Link>
          </div>
        </>
      ),
    })
  }

  const openDepartment = (dept) => {
    if (!dept?.name) return
    const members = employees.filter((e) =>
      dept.departmentId ? e.department?._id === dept.departmentId : e.department?.name === dept.name,
    )
    const activeCount = members.filter((e) => e.active).length
    edit({
      title: dept.name + " team",
      content: (
        <>
          <div className="detail-summary">
            <div className="detail-stat">
              <span>Total</span>
              <strong>{members.length}</strong>
            </div>
            <div className="detail-stat">
              <span>Active</span>
              <strong>{activeCount}</strong>
            </div>
            <div className="detail-stat">
              <span>Inactive</span>
              <strong>{members.length - activeCount}</strong>
            </div>
          </div>
          <div className="detail-list">
            {!members.length && <p>No employees in this department yet.</p>}
            {members.map((e) => (
              <div className="detail-row" key={e._id}>
                {person(e)}
                <div className="detail-row-meta">
                  {badge(e.active ? "Active" : "Inactive")}
                  <p>{e.designation?.name || "—"}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="detail-footer">
            <p>{plural(members.length, "member")}</p>
            {canEmp && (
              <Link to="/employees" className="btn-outline" onClick={() => edit(null)}>
                Open employees <FiArrowUpRight aria-hidden="true" />
              </Link>
            )}
          </div>
        </>
      ),
    })
  }

  const openMonth = (item) => {
    if (!item?.month) return
    const rows = salary
      .filter((r) => r.month === item.month)
      .sort((a, b) => (a.employee?.name || "").localeCompare(b.employee?.name || ""))
    const grossTotal = rows.reduce((sum, r) => sum + (r.gross ?? 0), 0)
    const dedTotal = rows.reduce((sum, r) => sum + (r.deductions ?? 0), 0)
    const netTotal = rows.reduce((sum, r) => sum + (r.net ?? 0), 0)
    const paidCount = rows.filter((r) => r.status === "Paid").length
    edit({
      title: "Payroll · " + (item.fullMonth || formatMonth(item.month)),
      content: (
        <>
          <div className="detail-summary">
            <div className="detail-stat">
              <span>Net total</span>
              <strong>{inr(netTotal)}</strong>
            </div>
            <div className="detail-stat">
              <span>Gross</span>
              <strong>{inr(grossTotal)}</strong>
            </div>
            <div className="detail-stat">
              <span>Deductions</span>
              <strong>{inr(dedTotal)}</strong>
            </div>
            <div className="detail-stat">
              <span>Paid</span>
              <strong>
                {paidCount}/{rows.length}
              </strong>
            </div>
          </div>
          <div className="detail-list">
            {!rows.length && <p>No payroll records generated for this month.</p>}
            {rows.map((r) => (
              <div className="detail-row" key={r._id}>
                {person(r.employee)}
                <div className="detail-row-meta">
                  <div>{inr(r.net)}</div>
                  {badge(r.status)}
                </div>
              </div>
            ))}
          </div>
          <div className="detail-footer">
            <p>{plural(rows.length, "payslip")}</p>
            <Link to="/salary" className="btn-outline" onClick={() => edit(null)}>
              Open salary <FiArrowUpRight aria-hidden="true" />
            </Link>
          </div>
        </>
      ),
    })
  }

  const openTaskStage = (stage) => {
    const rows = tasks.filter((t) => t.status === stage.name)
    edit({
      title: "Tasks · " + stage.name,
      content: (
        <>
          <div className="detail-summary">
            <div className="detail-stat">
              <span>Status</span>
              <strong>{stage.name}</strong>
            </div>
            <div className="detail-stat">
              <span>Count</span>
              <strong>{rows.length}</strong>
            </div>
          </div>
          <div className="detail-list">
            {!rows.length && <p>No tasks in {stage.name} status.</p>}
            {rows.map((t) => (
              <div className="detail-row" key={t._id}>
                <div>
                  <strong>{t.title}</strong>
                  <p>
                    {t.employee?.name || "Unassigned"} · Due {formatDate(t.deadline)}
                  </p>
                </div>
                <div className="detail-row-meta">{badge(t.priority || t.status)}</div>
              </div>
            ))}
          </div>
          <div className="detail-footer">
            <p>{plural(rows.length, "task")}</p>
            <Link to="/tasks" className="btn-outline" onClick={() => edit(null)}>
              Open tasks <FiArrowUpRight aria-hidden="true" />
            </Link>
          </div>
        </>
      ),
    })
  }

  return (
    <>
      <section className="overview">
        <div>
          <h1>{admin ? "Workforce overview" : "Welcome back, " + user.name.split(" ")[0]}</h1>
          <Clock />
        </div>
        {admin ? (
          <div className="overview-actions">
            {canReports && (
              <Link to="/reports" className="btn-outline">
                <FiBarChart2 aria-hidden="true" /> Reports
              </Link>
            )}
            {canEmp && (
              <button type="button" className="primary" onClick={() => employeeForm(props)}>
                <FiPlus aria-hidden="true" /> Add employee
              </button>
            )}
          </div>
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
                  " depts"
                }
                to="/employees"
              />
            )}
            {canAtt && (
              <Metric
                title="Present today"
                Icon={FiClock}
                value={current.Present}
                caption={current.Absent + " absent · " + current.Pending + " not checked in"}
                to="/attendance"
              />
            )}
            {canLeave && (
              <Metric
                title={canAtt ? "On leave today" : "Leave requests"}
                Icon={FiCalendar}
                value={canAtt ? current.Leave : pending.length}
                caption={canAtt ? "Approved time off" : "Pending requests"}
                to="/leaves"
              />
            )}
            {canTask && (
              <Metric
                title="Pending tasks"
                Icon={FiCheckSquare}
                value={stages[0].value}
                caption={stages[1].value + " active · " + stages[2].value + " done"}
                to="/tasks"
              />
            )}
          </div>
          <Operations {...props} pending={pending} />
          {(canAtt || canEmp || can(user, "directory")) && (
            <div className="charts">
              {canAtt && <Trends weekly={weekly} onSelect={openDay} />}
              {(canEmp || can(user, "directory")) && (
                <Ring title="Team distribution" data={distribution} onSelect={openDepartment} />
              )}
            </div>
          )}
          {(canSal || canTask) && (
            <div className="charts">
              {canSal && <Trends monthly={monthly} onSelect={openMonth} />}
              {canTask && <Breakdown title="Task status" data={stages} onSelect={openTaskStage} />}
            </div>
          )}
          <div className="dash-feed">
            {(canLeave || canEmp) && (
              <List
                title="Pending approvals"
                to={canLeave ? "/leaves" : "/requests"}
                rows={pendingApprovals}
                emptyText="No pending approvals"
                render={(r) => (
                  <Link to={r.to} className="item-link">
                    <div className="min-w-0">
                      <div className="item-title truncate">{r.title}</div>
                      <div className="item-sub truncate">{r.sub}</div>
                    </div>
                    {badge(r.tag)}
                  </Link>
                )}
              />
            )}
            {activities.length > 0 && (
              <List
                title="Recent activity"
                rows={activities}
                render={(r) => {
                  const target = r.deadline
                    ? "/tasks"
                    : r.type
                      ? "/leaves"
                      : r.month
                        ? "/salary"
                        : r.employeeId
                          ? "/employees"
                          : "/announcements"
                  const titleText =
                    r.title ||
                    (r.type
                      ? `${r.type} · ${r.employee?.name || "Employee"}`
                      : r.month
                        ? `Payroll · ${formatMonth(r.month)}`
                        : r.name)
                  const statusText = r.status || (r.employeeId ? "Profile" : "Published")
                  return (
                    <Link to={target} className="item-link">
                      <div className="min-w-0">
                        <div className="item-title truncate">{titleText}</div>
                        <div className="item-sub">{formatDateTime(r.updatedAt || r.createdAt)}</div>
                      </div>
                      {badge(statusText)}
                    </Link>
                  )
                }}
              />
            )}
            {upcoming}
          </div>
        </>
      ) : (
        <>
          <div className="tools">
            <button type="button" className="primary" onClick={() => applyLeave(props)}>
              Apply leave
            </button>
            <Link to="/attendance">View attendance</Link>
            <Link to="/tasks">View tasks</Link>
            {recent && (
              <button type="button" onClick={() => downloadSlip(recent, notify)}>
                Download salary slip
              </button>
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
