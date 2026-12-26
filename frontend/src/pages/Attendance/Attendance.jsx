import { useState } from "react"
import { attendance, punch } from "../../api/attendanceApi"
import { attendanceRows, time, hours, officeClosure } from "../../utils/attendance"
import Table, { badge, formatDate } from "../../components/Table/Table"
const statusCodes = {
  Present: "P", Late: "L", Absent: "A", "Half Day": "HD", "On Leave": "LV",
  Holiday: "H", "Weekly Off": "Off", "Not Checked In": "NC",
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
export default function Attendance(props) {
  const { admin, today, departments, employees, edit } = props
  const [month, set] = useState(today.slice(0, 7)),
    [date, choose] = useState(""),
    [dept, filter] = useState("")
  const start = month + "-01",
    days = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate()
  const rows = attendanceRows(props, start, month + "-" + days).filter(
    (r) => !dept || r.employee.department === dept || r.employee.department?._id === dept,
  )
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
        : {},
      submit: (data) =>
        attendance.create(
          row ? { ...data, employee: row.employee?._id, date: row.date } : data,
        ),
    })
  }
  return (
    <>
      {!admin && (
        <section className="panel">
          <Punch {...props} />
        </section>
      )}
      <div className="tools">
        <input
          type="month"
          aria-label="Month"
          value={month}
          onChange={(e) => {
            if (e.target.value) set(e.target.value)
            choose("")
          }}
        />
        {admin && (
          <>
            <input
              type="date"
              aria-label="Date"
              value={date}
              onChange={(e) => {
                choose(e.target.value)
                if (e.target.value) set(e.target.value.slice(0, 7))
              }}
            />
            <select aria-label="Department" value={dept} onChange={(e) => filter(e.target.value)}>
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
            <button className="primary" onClick={() => correct()}>
              Correct attendance
            </button>
          </>
        )}
      </div>
      {!admin && (
        <section className="panel grid grid-cols-7 gap-1 text-center">
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((s) => (
            <p key={s}>{s}</p>
          ))}
          {Array.from({ length: days }, (_, i) => {
            const row = rows.find(
              (r) =>
                Number(r.date.slice(-2)) === i + 1 &&
                (r.date <= today || r.status === "On Leave" || r.status === "Holiday"),
            )
            return (
              <div
                key={i}
                style={i === 0 ? { gridColumnStart: new Date(start).getUTCDay() + 1 } : {}}
                className="py-2"
                title={row?.status}
              >
                {i + 1}
                <div className="calendar">
                  {row && (
                    <span className={"badge " + row.status.split(" ")[0]}>
                      <span className="hidden min-[800px]:inline">{row.status}</span>
                      <span className="min-[800px]:hidden">{statusCodes[row.status] || row.status}</span>
                    </span>
                  )}
                </div>
              </div>
            )
          })}
          <div className="col-span-full flex flex-wrap gap-x-3 gap-y-1 border-t border-neutral-400/20 pt-3 text-xs min-[800px]:hidden">
            {Object.entries(statusCodes).map(([status, code]) =>
              rows.some((row) => row.status === status) && (
                <span key={status}><b>{code}</b> · {status}</span>
              )
            )}
          </div>
        </section>
      )}
      <Table
        rows={rows.filter(
          (r) =>
            date ? r.date === date : r.date <= today || r.status === "On Leave" || r.status === "Holiday",
        )}
        columns={{
          date: (r) => <span className="whitespace-nowrap">{formatDate(r.date)}</span>,
          ...(admin ? { employee: null } : {}),
          status: (r) => badge(r.status),
          checkIn: (r) => time(r.checkIn),
          checkOut: (r) => time(r.checkOut),
          hours,
          reason: null,
        }}
        actions={
          admin
            ? (r) =>
                r.date <= today &&
                !r.leave && (
                  <button type="button" className="btn-outline" onClick={() => correct(r)}>
                    Correct
                  </button>
                )
            : null
        }
      />
    </>
  )
}
