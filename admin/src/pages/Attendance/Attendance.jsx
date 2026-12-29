import { useLocation } from "react-router-dom"
import { useState } from "react"
import { attendance, punch } from "../../api/attendanceApi"
import { attendanceRows, time, hours, officeClosure } from "../../utils/attendance"
import Table, { badge, formatDate, formatMonth, person } from "../../components/Table/Table"
import { FiCalendar, FiList, FiChevronLeft, FiChevronRight } from "react-icons/fi"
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
  return (
    <div className="row">
      <div>
        <p>
          {openShift && openShift.date !== today
            ? "Open shift from " + formatDate(openShift.date)
            : "Today · " + (entry?.status || closure || "Not checked in")}
        </p>
        <h2>{hours(entry)} hours</h2>
        {entry?.checkIn && (
          <p>
            In: {time(entry.checkIn)}
            {entry.checkOut ? " · Out: " + time(entry.checkOut) : " · Open shift"}
          </p>
        )}
      </div>
      <button
        type="button"
        className="primary"
        disabled={busy || (entry ? !entry.checkIn || !!entry.checkOut : !!closure)}
        onClick={() => {
          setBusy(true)
          run(() => punch(action), "Attendance recorded")
            .catch(() => {})
            .finally(() => setBusy(false))
        }}
      >
        {entry?.checkOut
          ? "Checked out"
          : entry?.checkIn
            ? "Check out"
            : entry?.status || closure || "Check in"}
      </button>
    </div>
  )
}
const colors = {
  Present: "#117a5f", Late: "#b8620a", Absent: "#c4314c", "Half Day": "#3570c4",
  "On Leave": "#6253da", Holiday: "#0b7f91", "Weekly Off": "#6f788c", "Not Checked In": "#52566a",
}

function Marker({ status }) {
  return <span aria-hidden="true" className="day-mark" style={{ backgroundColor: colors[status] }} />
}

export default function Attendance(props) {
  const { today, departments, employees, edit, holidays } = props
  const [dept, filter] = useState("")
  const [dayOnly, limitDay] = useState(false)
  const [picked, select] = useState("")
  const { state } = useLocation()
  const [focus, setFocus] = useState(["Missing checkouts", "Awaiting check-in"].includes(state?.priority) ? state.priority : null)
  const [list, setList] = useState(Boolean(focus))
  const date = picked || today
  const month = date.slice(0, 7)
  const start = month + "-01"
  const first = new Date(start)
  const total = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  const records = attendanceRows(props, start, month + "-" + total)
    .filter(r => !dept || (r.employee.department?._id || r.employee.department) === dept)
    .filter(r => r.date <= today || ["On Leave", "Holiday", "Weekly Off"].includes(r.status))
  const byDate = new Map()
  for (const row of records) {
    if (!byDate.has(row.date)) byDate.set(row.date, {})
    const counts = byDate.get(row.date)
    counts[row.status] = (counts[row.status] || 0) + 1
  }
  const counts = byDate.get(date) || {}
  const selected = records.filter(row => row.date === date)
  const focused = focus === "Awaiting check-in"
    ? selected.filter(row => row.status === "Not Checked In")
    : focus && props.attendance.filter(row => row.checkIn && !row.checkOut &&
        employees.some(e => e.active && e._id === row.employee?._id) &&
        hours(row) === "Missing checkout" &&
        (!dept || (row.employee.department?._id || row.employee.department) === dept))
  const note = holidays.find(h => h.date === date)?.title
  function choose(day) {
    select(day === today ? "" : day)
    limitDay(true)
  }
  function correct(row) {
    const validStatuses = ["Present", "Late", "Half Day", "Absent", "Holiday", "Weekly Off"]
    edit({
      title: "Correct attendance",
      note: row ? row.employee?.name + " · " + formatDate(row.date) : undefined,
      fields: [
        ...(row ? [] : [["employee", employees], "date:date"]),
        ["status", validStatuses],
        "startTime:time:Check in:optional",
        "endTime:time:Check out:optional",
        "reason:textarea",
      ],
      validate: (data) => {
        if (!["Present", "Late", "Half Day"].includes(data.status)) return ""
        if (!data.startTime || !data.endTime) return "Check-in and check-out times are required"
        return data.startTime < data.endTime ? "" : "Check-out time must follow check-in time"
      },
      initial: row
        ? {
            ...row,
            status: validStatuses.includes(row.status) ? row.status : "",
            startTime: row.checkIn ? time(row.checkIn) : "",
            endTime: row.checkOut ? time(row.checkOut) : "",
          }
        : { date: date <= today ? date : today },
      submit: (data) =>
        attendance.create(
          row ? { ...data, employee: row.employee?._id, date: row.date } : data,
        ),
    })
  }
  function changeMonth(value) {
    if (!/^\d{4}-\d{2}$/.test(value)) return
    limitDay(false)
    select(value === today.slice(0, 7) ? "" : value + "-01")
  }
  function step(offset) {
    const next = new Date(start)
    next.setUTCMonth(next.getUTCMonth() + offset)
    changeMonth(next.toISOString().slice(0, 7))
  }
  return (
    <>
      <section className="panel attendance-month">
        {focus ? (
          <div className="row flex-wrap mb-4">
            <h2>{focus} · {focused.length}</h2>
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Department" className="w-auto" value={dept} onChange={e => filter(e.target.value)}>
                <option value="">All departments</option>
                {departments.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
              </select>
              <button type="button" className="btn-outline" onClick={() => setFocus(null)}>Show full month</button>
              <button type="button" className="primary" onClick={() => correct()}>Correct attendance</button>
            </div>
          </div>
        ) : (
          <div className="month-bar">
            <div className="flex flex-wrap items-center gap-3">
              <div className="month-nav">
                <button type="button" aria-label="Previous month" onClick={() => step(-1)}><FiChevronLeft aria-hidden="true" /></button>
                <input type="month" aria-label="Month" value={month} onChange={e => changeMonth(e.target.value)} />
                <button type="button" aria-label="Next month" onClick={() => step(1)}><FiChevronRight aria-hidden="true" /></button>
              </div>
              <select aria-label="Department" className="w-auto min-h-[34px] py-1 text-[13px]" value={dept} onChange={e => filter(e.target.value)}>
                <option value="">All departments</option>
                {departments.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="view-switch" role="group" aria-label="Attendance view">
                <button type="button" aria-pressed={!list} onClick={() => setList(false)}><FiCalendar aria-hidden="true" />Calendar</button>
                <button type="button" aria-pressed={list} onClick={() => { limitDay(false); setList(true) }}><FiList aria-hidden="true" />List</button>
              </div>
              <button type="button" className="primary" onClick={() => correct()}>Correct attendance</button>
            </div>
          </div>
        )}
        {list ? (
          <>
            {!focus && <div className="team-filters mb-3">
              <input aria-label="Date" type="date" value={dayOnly ? date : ""}
                onChange={e => e.target.value ? choose(e.target.value) : limitDay(false)} />
              {dayOnly && <button type="button" className="btn-outline" onClick={() => limitDay(false)}>Full month</button>}
            </div>}
            <Table key={[focus, month, dept, dayOnly ? date : ""].join("/")}
              rows={focus ? focused : dayOnly ? selected : records} emptyText="No records for this selection"
              columns={{
                date: r => <span className="whitespace-nowrap">{formatDate(r.date)}</span>,
                employee: r => person(r.employee),
                status: r => badge(r.status),
                checkIn: r => <span className="whitespace-nowrap tabular-nums">{time(r.checkIn)}</span>,
                checkOut: r => <span className="whitespace-nowrap tabular-nums">{time(r.checkOut)}</span>,
                hours: r => <span className="whitespace-nowrap tabular-nums">{duration(r)}</span>,
                reason: null,
              }}
              sortValues={{ hours: r => Number(hours(r)) || 0 }}
              actions={row => row.date <= today && !row.leave && (
                <button type="button" className="btn-outline" onClick={() => correct(row)}>Correct</button>
              )}
            />
          </>
        ) : (
          <div className="month-body">
            <div className="min-w-0">
              <div className="day-grid" role="group" aria-label={formatMonth(month)}>
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => <span key={d}>{d}</span>)}
                {Array.from({ length: total }, (_, i) => {
                  const day = month + "-" + String(i + 1).padStart(2, "0")
                  const summary = byDate.get(day) || {}
                  const labels = Object.keys(colors).filter(label => summary[label])
                  const description = labels.map(label => label + " " + summary[label]).join(", ")
                  return (
                    <button type="button" key={day} style={i === 0 ? { gridColumnStart: first.getUTCDay() + 1 } : undefined}
                      aria-label={formatDate(day) + " " + description} title={description}
                      aria-current={day === today ? "date" : undefined}
                      aria-pressed={day === date} onClick={() => choose(day)}>
                      {i + 1}
                      <span className="day-mix" aria-hidden="true">
                        {labels.map(label => <span key={label} style={{ flex: summary[label], background: colors[label] }} />)}
                      </span>
                    </button>
                  )
                })}
              </div>
              <div className="cal-legend" aria-label="Status color legend">
                {Object.keys(colors).map((label) => (
                  <span key={label}>
                    <Marker status={label} />{label}
                  </span>
                ))}
              </div>
            </div>
            <div className="day-info">
              <div aria-live="polite">
                <div className="row">
                  <h2>{formatDate(date)}</h2>
                  {date !== today && <button type="button" onClick={() => choose(today)}>Today</button>}
                </div>
                <p>{selected.length} {selected.length === 1 ? "employee" : "employees"}{note && " · " + note}</p>
              </div>
              <h3>Daily breakdown</h3>
              {Object.keys(colors).map(label => counts[label] && (
                <div key={label} className="month-count">
                  <Marker status={label} />{label}<strong>{counts[label]}</strong>
                </div>
              ))}
              {selected.length ? (
                <button type="button" className="btn-outline day-records" onClick={() => { limitDay(true); setList(true) }}>
                  View daily records <FiChevronRight aria-hidden="true" />
                </button>
              ) : <p>No records for this date</p>}
            </div>
          </div>
        )}
      </section>
    </>
  )
}
