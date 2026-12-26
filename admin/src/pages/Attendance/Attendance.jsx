import { useState } from "react"
import { attendance, punch } from "../../api/attendanceApi"
import { regularizations as regApi } from "../../api/hrmsApi"
import { attendanceRows, time, hours, officeClosure } from "../../utils/attendance"
import Table, { badge, formatDate, formatDateTime, person } from "../../components/Table/Table"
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
  const { today, departments, employees, regularizations = [], edit } = props
  const [tab, setTab] = useState("records")
  const [regFilter, setRegFilter] = useState("All")
  const [month, set] = useState(today.slice(0, 7)),
    [date, choose] = useState(""),
    [dept, filter] = useState("")
  const start = month + "-01",
    days = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate()
  const rows = attendanceRows(props, start, month + "-" + days).filter(
    (r) => !dept || r.employee.department === dept || r.employee.department?._id === dept,
  )
  const pendingRegs = regularizations.filter((r) => r.status === "Pending").length
  const visibleRegs =
    regFilter === "All" ? regularizations : regularizations.filter((r) => r.status === regFilter)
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
  function decideReg(row, status) {
    edit({
      title: status + " attendance request",
      note: (
        <div className="space-y-1">
          <strong>{row.employee?.name} · {formatDate(row.date)}</strong>
          <p>{row.requestType} → {row.requestedStatus}</p>
          <p>
            In: {row.requestedCheckIn || "Keep existing"} · Out: {row.requestedCheckOut || "Keep existing"}
          </p>
          <p className="break-words">{row.reason}</p>
        </div>
      ),
      fields:
        status === "Rejected"
          ? ["feedback:textarea:Rejection reason"]
          : ["feedback:textarea:Admin note:optional"],
      action: status === "Approved" ? "Approve & sync attendance" : "Reject",
      message: status === "Approved" ? "Request approved and attendance synced" : "Request rejected",
      submit: (data) => regApi.update(row._id, { status, ...data }),
    })
  }
  return (
    <>
      <div className="tab-strip" role="tablist" aria-label="Attendance views">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "records"}
          className={tab === "records" ? "active" : ""}
          onClick={() => setTab("records")}
        >
          Attendance records
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "requests"}
          className={tab === "requests" ? "active" : ""}
          onClick={() => setTab("requests")}
        >
          Regularization requests
          {pendingRegs > 0 && <span className="tab-count">{pendingRegs}</span>}
        </button>
      </div>
      {tab === "records" ? (
        <>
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
            <button type="button" className="primary" onClick={() => correct()}>
              Correct attendance
            </button>
          </div>
          <Table
            rows={rows.filter(
              (r) =>
                date
                  ? r.date === date
                  : r.date <= today || r.status === "On Leave" || r.status === "Holiday",
            )}
            columns={{
              date: (r) => <span className="whitespace-nowrap">{formatDate(r.date)}</span>,
              employee: null,
              status: (r) => badge(r.status),
              checkIn: (r) => time(r.checkIn),
              checkOut: (r) => time(r.checkOut),
              hours,
              reason: null,
            }}
            actions={(r) =>
              r.date <= today &&
              !r.leave && (
                <button type="button" className="btn-outline" onClick={() => correct(r)}>
                  Correct
                </button>
              )
            }
          />
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {["All", "Pending", "Approved", "Rejected"].map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={regFilter === s}
                className={regFilter === s ? "primary" : "btn-outline"}
                onClick={() => setRegFilter(s)}
              >
                {s} · {s === "All" ? regularizations.length : regularizations.filter((r) => r.status === s).length}
              </button>
            ))}
          </div>
          <Table
            key={regFilter}
            rows={visibleRegs}
            stickyActions
            searchKeys={["employee", "date", "requestType", "requestedStatus", "reason", "status"]}
            emptyText="No attendance regularization requests"
            columns={{
              employee: (r) => (r.employee ? person(r.employee) : "—"),
              date: (r) => <span className="whitespace-nowrap">{formatDate(r.date)}</span>,
              requestType: null,
              requested: (r) => (
                <div className="whitespace-nowrap">
                  <div>{badge(r.requestedStatus)}</div>
                  <p className="text-xs mt-1">
                    {r.requestedCheckIn || "—"} – {r.requestedCheckOut || "—"}
                  </p>
                </div>
              ),
              reason: (r) => (
                <div>
                  <div>{r.reason}</div>
                  {r.feedback && <p className="text-xs mt-1">Note: {r.feedback}</p>}
                </div>
              ),
              status: (r) => (
                <div>
                  {badge(r.status)}
                  {r.decidedAt && <p className="text-xs mt-1 whitespace-nowrap">{formatDateTime(r.decidedAt)}</p>}
                </div>
              ),
            }}
            actions={(r) =>
              r.status === "Pending" ? (
                <>
                  <button type="button" className="btn-success" onClick={() => decideReg(r, "Approved")}>
                    Approve
                  </button>
                  <button type="button" className="btn-danger" onClick={() => decideReg(r, "Rejected")}>
                    Reject
                  </button>
                </>
              ) : null
            }
          />
        </>
      )}
    </>
  )
}
