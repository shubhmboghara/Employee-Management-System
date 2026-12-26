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
import { attendanceRows, time, hours } from "../../utils/attendance"
import { inr, badge, formatDate, formatMonth } from "../../components/Table/Table"
import { applyLeave } from "../Leaves/Leaves"
import { Punch } from "../Attendance/Attendance"
import { downloadSlip } from "../../api/salaryApi"
const colors = ["#7164ed", "#45bba9", "#ffaf70", "#89afff", "#d395d8", "#929bb0"]
function ChartTooltip({ active, payload, weekly }) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload
  if (!row) return null
  const items = weekly
    ? ["Present", "Leave", "Absent", "Pending"]
        .filter((key) => key !== "Pending" || row[key] > 0)
        .map((key, i) => ({
          key,
          label: key === "Pending" ? "Not checked in" : key,
          value: row[key] ?? 0,
          color: key === "Pending" ? "#929bb0" : colors[i],
        }))
    : [{ key: "Payroll", label: "Net payroll", value: inr(row.Payroll ?? 0), color: colors[0] }]
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">{weekly ? row.fullDate || row.name : row.fullMonth || row.name}</div>
      {items.map((item) => (
        <div className="chart-tooltip-row" key={item.key}>
          <span className="chart-tooltip-label">
            <span className="chart-tooltip-dot" style={{ background: item.color }} />
            {item.label}
          </span>
          <span className="chart-tooltip-val">{item.value}</span>
        </div>
      ))}
      <div className="chart-tooltip-hint">Click for details →</div>
    </div>
  )
}
function PieTooltip({ active, payload, total }) {
  if (!active || !payload?.length) return null
  const item = payload[0]?.payload
  if (!item) return null
  const pct = total ? Math.round((item.value / total) * 100) : 0
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">{item.name}</div>
      <div className="chart-tooltip-row">
        <span className="chart-tooltip-label">
          <span className="chart-tooltip-dot" style={{ background: item.fill || colors[0] }} />
          Employees
        </span>
        <span className="chart-tooltip-val">
          {item.value} ({pct}%)
        </span>
      </div>
    </div>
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
        <Link to={to} aria-label={"View " + title}>
          <FiArrowUpRight />
        </Link>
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
          {onSelect && <p className="chart-hint">Click any status to view dates</p>}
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
function Ring({ data, title }) {
  const total = data.reduce((a, b) => a + b.value, 0)
  const chartData = data.map((r, i) => ({ ...r, fill: colors[i % 6] }))
  return (
    <section className="panel chart-panel">
      <h2>{title}</h2>
      <div className="distribution">
        <div className="relative" style={{ width: 176, height: 180 }}>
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
            />
            <Tooltip
              content={<PieTooltip total={total} />}
              allowEscapeViewBox={{ x: false, y: false }}
              wrapperStyle={{ zIndex: 40, pointerEvents: "none", outline: "none" }}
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
          {chartData.map((r, i) => (
            <div className="row py-1" key={i}>
              <p>
                <i style={{ background: r.fill }} />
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
    <section className="panel chart-panel">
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
          <Chart data={weekly || monthly} margin={{ left: 0, right: 12, top: 10, bottom: 0 }}>
            <defs>
              <linearGradient id="salaryFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={colors[0]} stopOpacity={0.23} />
                <stop offset="100%" stopColor={colors[0]} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="var(--line)" />
            <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} tickMargin={8} />
            <YAxis
              width={weekly ? 26 : 48}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              fontSize={11}
              tickFormatter={(n) => (n >= 1000 ? Math.round(n / 1000) + "k" : n)}
            />
            <Tooltip
              content={<ChartTooltip weekly={Boolean(weekly)} />}
              allowEscapeViewBox={{ x: false, y: false }}
              offset={14}
              wrapperStyle={{ zIndex: 40, pointerEvents: "none", outline: "none" }}
              cursor={
                weekly
                  ? { fill: "rgba(113, 100, 237, 0.08)", radius: 6 }
                  : { stroke: colors[0], strokeWidth: 1.5, strokeDasharray: "4 4" }
              }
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
                dot={{ r: 3.5, fill: colors[0], stroke: "var(--card)", strokeWidth: 2 }}
                activeDot={{ r: 6, fill: colors[0], stroke: "#fff", strokeWidth: 2 }}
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
  const { user, today, edit, holidays, announcements, tasks, salary, balances, notify } = props
  const [downloading, setDownloading] = useState(false)
  const { stages } = summary(props)
  const recent = [...salary].sort((a, b) => b.month.localeCompare(a.month))[0]
  const upcoming = (
    <List
      title="Upcoming holidays"
      to="/holidays"
      rows={holidays.filter((h) => h.date >= today)}
      render={(r) => (
        <>
          {r.title}
          <p>{formatDate(r.date)}</p>
        </>
      )}
    />
  )
  const month = attendanceRows(props, today.slice(0, 7) + "-01", today)
  const openAttendanceStatus = ({ name }) => {
    const rows = month.filter((r) => r.status === name)
    edit({
      title: name + " · " + formatMonth(today.slice(0, 7)),
      content: (
        <>
          <div className="detail-summary">
            <div className="detail-stat">
              <span>Status</span>
              <strong>{name}</strong>
            </div>
            <div className="detail-stat">
              <span>Days</span>
              <strong>{rows.length}</strong>
            </div>
          </div>
          <div className="detail-list">
            {!rows.length && <p>No {name.toLowerCase()} records this month.</p>}
            {rows.map((r, i) => (
              <div className="detail-row" key={r._id || r.date + i}>
                <div>
                  <strong>{formatDate(r.date)}</strong>
                  <p>
                    {r.checkIn
                      ? time(r.checkIn) + " – " + (r.checkOut ? time(r.checkOut) : "Open")
                      : "No check-in recorded"}
                  </p>
                </div>
                <div className="detail-row-meta">
                  {badge(r.status)}
                  {r.checkIn && <p>{hours(r) === "Missing checkout" ? "Missing checkout" : hours(r) + " hrs"}</p>}
                </div>
              </div>
            ))}
          </div>
          <div className="detail-footer">
            <p>{rows.length} day(s) shown</p>
            <Link to="/attendance" className="btn-outline" onClick={() => edit(null)}>
              Open attendance <FiArrowUpRight />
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
          <h1>{"Welcome back, " + user.name.split(" ")[0]}</h1>
          <Clock />
        </div>
        <div>
          {user.employeeId} · {user.designation?.name} · {user.department?.name}
        </div>
      </section>
      <>
          <div className="tools">
            <button
              type="button"
              className="primary"
              onClick={() => applyLeave(props)}
            >
              Apply leave
            </button>
            <Link to="/attendance">View attendance</Link>
            <Link to="/tasks">View tasks</Link>
            {recent && (
              <button
                type="button"
                disabled={downloading}
                onClick={async () => {
                  setDownloading(true)
                  try {
                    await downloadSlip(recent, notify)
                  } finally {
                    setDownloading(false)
                  }
                }}
              >
                {downloading ? "Saving…" : "Download salary slip"}
              </button>
            )}
          </div>
          <div className="pairs">
            {props.onboarding && props.onboarding.progress < 100 && (
              <section className="panel col-span-full">
                <div className="row flex-wrap gap-2 mb-2">
                  <div>
                    <h2>Onboarding progress · {props.onboarding.status}</h2>
                    <p>{props.onboarding.requiredDone} of {props.onboarding.requiredTotal} required steps complete</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link to="/documents" className="btn-outline">Upload documents</Link>
                    <Link to="/profile" className="primary">Complete checklist</Link>
                  </div>
                </div>
                <div className="track">
                  <div style={{ width: props.onboarding.progress + "%", background: "var(--brand)" }} />
                </div>
              </section>
            )}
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
              onSelect={openAttendanceStatus}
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
    </>
  )
}
