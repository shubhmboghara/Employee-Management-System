import { attendanceColors } from "../../config/attendanceColors"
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
import { FiPlus, FiUsers, FiClock, FiCalendar, FiCheckSquare, FiArrowUpRight } from "react-icons/fi"
import { summary } from "../../utils/dashboard"
import { attendanceRows, time, hours } from "../../utils/attendance"
import { inr, person, badge, formatDate, formatMonth, formatDateTime } from "../../components/Table/Table"
import { employeeForm } from "../Employees/Employees"
import { applyLeave } from "../Leaves/Leaves"
import { Punch } from "../Attendance/Attendance"
import { downloadSlip } from "../../api/salaryApi"
import { can } from "../../utils/rbac"
const weeklyColors = {
  Present: attendanceColors.Present,
  Leave: attendanceColors["On Leave"],
  Absent: attendanceColors.Absent,
  Pending: attendanceColors["Not Checked In"],
}
const colors = ["#7164ed", "#45bba9", "#ffaf70", "#89afff", "#d395d8", "#929bb0"]
// Keep the popover mounted while the pointer crosses the gap from the chart.
function useChartDetails(onSelect) {
  const container = useRef(null)
  const [tip, setTip] = useState(null)
  const close = () => setTip(null)
  function show(item, event) {
    if (!item || !container.current || !Number.isFinite(event?.clientY)) return
    const rect = container.current.getBoundingClientRect()
    const above = event.clientY > window.innerHeight / 2
    const x = Math.min(Math.max(event.clientX, 120), window.innerWidth - 120)
    setTip((prev) => prev?.item.name === item.name ? prev : {
      item,
      style: {
        left: x - rect.left,
        ...(above ? { bottom: rect.bottom - event.clientY + 1 } : { top: event.clientY - rect.top + 1 }),
      },
    })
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
        {onSelect && <span className="chart-tooltip-hint block">Click for details →</span>}
      </button>
    )
  }
  return {
    show, render,
    containerProps: {
      ref: container,
      onMouseLeave: close,
      onKeyDown: (event) => { if (event.key === "Escape") close() },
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
        .map(key => ({
          key,
          label: key === "Pending" ? "Not checked in" : key,
          value: row[key] ?? 0,
          color: weeklyColors[key],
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
      <span className="chart-tooltip-title block">{weekly ? row.fullDate || row.name : row.fullMonth || row.name}</span>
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
function Breakdown({ title, data, onSelect }) {
  const total = data.reduce((sum, row) => sum + row.value, 0)
  return (
    <section className="panel">
      <div className="row">
        <div>
          <h2>{title}</h2>
          {onSelect && <p className="chart-hint">Click any status to view items</p>}
        </div>
        <p>{total} total</p>
      </div>
      {data.map(({ name, value }, index) => {
        const pct = total ? Math.round((value / total) * 100) : 0
        const barColor =
          title === "Task status"
            ? [colors[2], colors[0], colors[1]][index]
            : [colors[1], colors[2], colors[3], "#eb8793", colors[0]][index]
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
              <div style={{ width: (total ? (value / total) * 100 : 0) + "%", background: barColor }} />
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
    </section>
  )
}
function Ring({ data, title, onSelect }) {
  const total = data.reduce((a, b) => a + b.value, 0)
  const details = useChartDetails(onSelect)
  const chartData = data.map((r, i) => ({ ...r, fill: colors[i % 6] }))
  return (
    <section className="panel chart-panel">
      <div className="row">
        <div>
          <h2>{title}</h2>
          {onSelect && <p className="chart-hint">Hover or click any department for members</p>}
        </div>
      </div>
      <div className="distribution">
        <div className="relative" {...details.containerProps} style={{ width: 176, height: 180 }}>
          <PieChart width={176} height={180}>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              innerRadius={56}
              outerRadius={78}
              paddingAngle={2}
              cornerRadius={4}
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
                  <i style={{ background: r.fill }} />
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
    const item =
      (Number.isInteger(idx) && idx >= 0 && idx < data.length ? data[idx] : null) ||
      data.find((d) => d.name === state.activeLabel)
    return item
  }
  return (
    <section className="panel chart-panel">
      <div className="row flex-wrap">
        <div>
          <h2>{weekly ? "Weekly attendance" : "Salary expenses"}</h2>
          {onSelect && (
            <p className="chart-hint">
              {weekly ? "Hover or click any day for attendance list" : "Hover or click any month for payroll breakdown"}
            </p>
          )}
        </div>
        <p className="legend">
          {weekly
            ? ["Present", "Leave", "Absent"].map(k => (
                <span key={k}>
                  <i style={{ background: weeklyColors[k] }} />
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
      <div {...details.containerProps} className={weekly ? "relative h-52 mt-5" : "relative h-44 mt-3"}>
        <ResponsiveContainer width="100%" height="100%">
          <Chart
            data={data}
            margin={{ left: 0, right: 12, top: 10, bottom: 0 }}
            onMouseMove={(state, event) => details.show(chartItem(state), event)}
            onClick={(state) => {
              const item = chartItem(state)
              if (item) details.select(item)
            }}
            style={{ cursor: onSelect ? "pointer" : "default" }}
          >
            <defs>
              <linearGradient id="salaryFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={colors[0]} stopOpacity={0.23} />
                <stop offset="100%" stopColor={colors[0]} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="var(--line)" />
            <XAxis dataKey="name" tickFormatter={(name) => name.split(" ")[0]} tickLine={false} axisLine={false} fontSize={12} tickMargin={8} />
            <YAxis
              width={weekly ? 26 : 48}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              fontSize={11}
              tickFormatter={(n) => (n >= 1000 ? Math.round(n / 1000) + "k" : n)}
            />
            <Tooltip
              content={() => null}
              cursor={
                weekly
                  ? { fill: "rgba(113, 100, 237, 0.08)", radius: 6 }
                  : { stroke: colors[0], strokeWidth: 1.5, strokeDasharray: "4 4" }
              }
            />
            {weekly ? (
              ["Present", "Leave", "Absent"].map(key => (
                <Bar
                  key={key}
                  dataKey={key}
                  fill={weeklyColors[key]}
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
                dot={{ r: 3.5, fill: colors[0], stroke: "var(--card)", strokeWidth: 2 }}
                activeDot={{ r: 6, fill: colors[0], stroke: "#fff", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            )}
          </Chart>
        </ResponsiveContainer>
        {details.render((row) => <ChartTooltip row={row} weekly={weekly} />)}
      </div>
      {onSelect && (
        <div className="chart-chips">
          {data.map((item) => (
            <button
              type="button"
              key={item.date || item.month || item.name}
              className="chart-chip"
              onClick={() => onSelect(item)}
            >
              {item.name}
            </button>
          ))}
        </div>
      )}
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
                      {hours(r) === "Missing checkout" ? " · Missing checkout" : " · " + hours(r) + "h"}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="detail-footer">
            <p>{rows.length} record(s)</p>
            <Link to="/attendance" className="btn-outline" onClick={() => edit(null)}>
              Open attendance <FiArrowUpRight />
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
            <p>{members.length} member(s)</p>
            {canEmp && (
              <Link to="/employees" className="btn-outline" onClick={() => edit(null)}>
                Open employees <FiArrowUpRight />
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
            <p>{rows.length} payslip(s)</p>
            <Link to="/salary" className="btn-outline" onClick={() => edit(null)}>
              Open salary <FiArrowUpRight />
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
            <p>{rows.length} task(s)</p>
            <Link to="/tasks" className="btn-outline" onClick={() => edit(null)}>
              Open tasks <FiArrowUpRight />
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
            <button className="primary" onClick={() => applyLeave(props)}>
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
