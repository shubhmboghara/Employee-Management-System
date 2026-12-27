import { useState } from "react"
import { punch } from "../../api/attendanceApi"
import { attendanceRows, time, hours, officeClosure } from "../../utils/attendance"
import Table, { badge, formatDate, formatMonth } from "../../components/Table/Table"
import { FiCalendar, FiList, FiChevronLeft, FiChevronRight, FiClock } from "react-icons/fi"
import "./Attendance.css"

function duration(row) {
  if (!row?.checkIn) return "—"
  if (hours(row) === "Missing checkout") return "Missing checkout"
  const end = row.checkOut ? Date.parse(row.checkOut) : Date.now()
  const minutes = Math.max(0, Math.floor((end - Date.parse(row.checkIn)) / 60000))
  return Math.floor(minutes / 60) + "h " + (minutes % 60) + "m"
}

export function Punch(props) {
  const { today, run, attendance } = props
  const openShift = attendance.find(
    (r) => r.checkIn && !r.checkOut && Date.now() - Date.parse(r.checkIn) < 86400000,
  )
  const entry = openShift || attendance.find((r) => r.date === today)
  const closure =
    props.user.joiningDate > today
      ? "Before joining date"
      : officeClosure(today, props.settings, props.holidays)
  const [busy, setBusy] = useState(false)
  const action = entry ? "check-out" : "check-in"
  const missing = hours(entry) === "Missing checkout"
  const canPunch = entry ? openShift : !closure
  const status = missing ? "Missing checkout" : entry?.status || closure || "Not checked in"
  const control = canPunch && (
    <button className="primary" disabled={busy} aria-busy={busy} onClick={() => {
      setBusy(true)
      run(() => punch(action), "Attendance recorded")
        .catch(() => {})
        .finally(() => setBusy(false))
    }}>
      {entry ? "Check out" : "Check in"}
    </button>
  )
  if (props.detailed) return (
    <section className="panel punch-summary">
      <div className="shift-title">
        <FiClock aria-hidden="true" />
        <div>
          <h2>{openShift && entry.date !== today ? "Open shift" : "Today"} · {formatDate(entry?.date || today)}</h2>
          <p>{status}{entry?.checkOut ? " · Checked out" : ""}</p>
        </div>
      </div>
      <ShiftTimes entry={entry} />
      {control}
    </section>
  )
  return (
    <div className="row">
      <div>
        <p>
          {openShift && openShift.date !== today
            ? "Open shift from " + formatDate(openShift.date)
            : "Today · " + (entry?.status || closure || "Not checked in")}
        </p>
        <h2>{entry?.checkIn ? duration(entry) : "0h 0m"}</h2>
        {entry?.checkIn && (
          <p>
            In: {time(entry.checkIn)}
            {entry.checkOut ? " · Out: " + time(entry.checkOut) : " · Open shift"}
          </p>
        )}
      </div>
      {control}
    </div>
  )
}

function ShiftTimes({ entry }) {
  return (
    <dl className="shift-times">
      <div><dt>In · IST</dt><dd>{time(entry?.checkIn)}</dd></div>
      <div><dt>Out · IST</dt><dd>{time(entry?.checkOut)}</dd></div>
      <div><dt>Worked</dt><dd>{duration(entry)}</dd></div>
    </dl>
  )
}

const colors = {
  Present: "#16876a", Late: "#ce770b", Absent: "#db425e", "Half Day": "#3576c5",
  "On Leave": "#7660d7", Holiday: "#0b91a5", "Weekly Off": "#929aab", "Not Checked In": "#52566a",
}

function Marker({ status }) {
  return <span aria-hidden="true" className="day-mark" style={{ backgroundColor: colors[status] }} />
}

export default function Attendance(props) {
  const { today, user, holidays } = props
  const [picked, select] = useState("")
  const [list, setList] = useState(false)
  const date = picked || today
  const month = date.slice(0, 7)
  const start = month + "-01"
  const first = new Date(start)
  const total = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  const records = attendanceRows(props, start, month + "-" + total)
    .filter(r => r.date <= today || ["On Leave", "Holiday", "Weekly Off"].includes(r.status))
  const byDate = new Map(records.map(r => [r.date, r]))
  const entry = byDate.get(date)
  const status = entry?.status || (date < user.joiningDate ? "Before joining" : date > today ? "Upcoming" : "No record")
  const note = holidays.find(h => h.date === date)?.title || entry?.reason
  function changeMonth(value) {
    if (!/^\d{4}-\d{2}$/.test(value)) return
    select(value === today.slice(0, 7) ? "" : value + "-01")
  }
  function step(offset) {
    const next = new Date(start)
    next.setUTCMonth(next.getUTCMonth() + offset)
    changeMonth(next.toISOString().slice(0, 7))
  }
  return (
    <>
      <Punch {...props} detailed />
      <section className="panel attendance-month">
        <div className="month-bar">
          <div className="month-nav">
            <button aria-label="Previous month" onClick={() => step(-1)}><FiChevronLeft /></button>
            <input type="month" aria-label="Month" value={month} onChange={e => changeMonth(e.target.value)} />
            <button aria-label="Next month" onClick={() => step(1)}><FiChevronRight /></button>
          </div>
          <div className="view-switch" role="group" aria-label="Attendance view">
            <button aria-pressed={!list} onClick={() => setList(false)}><FiCalendar />Calendar</button>
            <button aria-pressed={list} onClick={() => setList(true)}><FiList />List</button>
          </div>
        </div>
        {list ? (
          <Table key={month} rows={records} emptyText="No attendance records this month"
            columns={{
              date: r => formatDate(r.date), status: r => badge(r.status),
              checkIn: r => time(r.checkIn), checkOut: r => time(r.checkOut),
              hours: duration, reason: null,
            }}
            sortValues={{ hours: r => Number(hours(r)) || 0 }}
          />
        ) : (
          <div className="month-body">
            <div className="day-grid" role="group" aria-label={formatMonth(month)}>
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => <span key={d}>{d}</span>)}
              {Array.from({ length: total }, (_, i) => {
                const day = month + "-" + String(i + 1).padStart(2, "0")
                const row = byDate.get(day)
                return (
                  <button key={day} style={i === 0 ? { gridColumnStart: first.getUTCDay() + 1 } : undefined}
                     title={row?.status} aria-label={formatDate(day) + (row ? " · " + row.status : "")}
                    aria-current={day === today ? "date" : undefined}
                    aria-pressed={day === date} onClick={() => select(day === today ? "" : day)}>
                    {i + 1}
                    {row && <Marker status={row.status} />}
                  </button>
                )
              })}
            </div>
            <div className="day-info">
              <div aria-live="polite">
                <div className="row">
                  <h2>{formatDate(date)}</h2>
                  {date !== today && <button onClick={() => select("")}>Today</button>}
                </div>
                <p>{status}{note && " · " + note}</p>
                {entry?.checkIn && <ShiftTimes entry={entry} />}
              </div>
              <h3>Month by status</h3>
              {Object.keys(colors).map(label => {
                const count = records.filter(r => r.status === label).length
                return count > 0 && <div key={label} className="month-count">
                  <Marker status={label} />{label}<strong>{count}</strong>
                </div>
              })}
              {!records.length && <p>No records this month</p>}
            </div>
          </div>
        )}
      </section>
    </>
  )
}
