import { useState } from "react"
import { punch } from "../../api/attendanceApi"
import { regularizations as regApi } from "../../api/hrmsApi"
import { attendanceRows, time, hours, officeClosure } from "../../utils/attendance"
import { REGULARIZATION_TYPES } from "../../utils/hrms"
import Table, { badge, formatDate, formatDateTime } from "../../components/Table/Table"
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
  const { today, user, regularizations = [], edit } = props
  const [tab, setTab] = useState("records")
  const [month, set] = useState(today.slice(0, 7))
  const start = month + "-01",
    days = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate()
  const rows = attendanceRows(props, start, month + "-" + days)
  function requestRegularization(row) {
    const inferredType = !row
      ? "Missing Both"
      : row.checkIn && !row.checkOut
        ? "Missing Check-Out"
        : !row.checkIn && row.checkOut
          ? "Missing Check-In"
          : row.status === "Absent"
            ? "Missing Both"
            : "Status Correction"
    edit({
      title: "Request attendance regularization",
      note: row ? "Date: " + formatDate(row.date) + " (current: " + row.status + ")" : "Submit missing punch or correction request for admin review.",
      fields: [
        "date:date",
        ["requestType", REGULARIZATION_TYPES],
        ["requestedStatus", ["Present", "Late", "Half Day"]],
        "requestedCheckIn:time:Check-in (IST):optional",
        "requestedCheckOut:time:Check-out (IST):optional",
        "reason:textarea",
      ],
      initial: {
        date: row?.date || today,
        requestType: inferredType,
        requestedStatus: ["Present", "Late", "Half Day"].includes(row?.status) ? row.status : "Present",
        requestedCheckIn: row?.checkIn ? time(row.checkIn) : props.settings?.startTime || "09:30",
        requestedCheckOut: row?.checkOut ? time(row.checkOut) : props.settings?.endTime || "18:00",
      },
      validate: (data) => {
        if (data.date > today) return "Future dates cannot be regularized"
        if (user.joiningDate && data.date < user.joiningDate) return "Date precedes joining date"
        const needIn = ["Missing Check-In", "Missing Both", "Status Correction"].includes(data.requestType)
        const needOut = ["Missing Check-Out", "Missing Both", "Status Correction"].includes(data.requestType)
        if (needIn && !data.requestedCheckIn) return "Requested check-in time is required"
        if (needOut && !data.requestedCheckOut) return "Requested check-out time is required"
        if (data.requestedCheckIn && data.requestedCheckOut && data.requestedCheckIn >= data.requestedCheckOut)
          return "Check-out time must follow check-in time"
        return ""
      },
      action: "Submit request",
      message: "Regularization request submitted",
      submit: (data) => regApi.create(data),
    })
  }
  return (
    <>
      <section className="panel">
        <Punch {...props} />
      </section>
      <div className="tab-strip" role="tablist" aria-label="Attendance views">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "records"}
          className={tab === "records" ? "active" : ""}
          onClick={() => setTab("records")}
        >
          My attendance
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "requests"}
          className={tab === "requests" ? "active" : ""}
          onClick={() => setTab("requests")}
        >
          Correction requests
          {regularizations.filter((r) => r.status === "Pending").length > 0 && (
            <span className="tab-count">{regularizations.filter((r) => r.status === "Pending").length}</span>
          )}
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
              }}
            />
            <button type="button" className="primary" onClick={() => requestRegularization()}>
              + Request correction
            </button>
          </div>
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
          <Table
            rows={rows.filter(
              (r) => r.date <= today || r.status === "On Leave" || r.status === "Holiday",
            )}
            columns={{
              date: (r) => <span className="whitespace-nowrap">{formatDate(r.date)}</span>,
              status: (r) => badge(r.status),
              checkIn: (r) => time(r.checkIn),
              checkOut: (r) => time(r.checkOut),
              hours,
              reason: null,
            }}
            actions={(r) =>
              r.date <= today &&
              !r.leave &&
              r.status !== "On Leave" && (
                <button type="button" className="btn-outline" onClick={() => requestRegularization(r)}>
                  Regularize
                </button>
              )
            }
          />
        </>
      ) : (
        <>
          <div className="flex justify-end">
            <button type="button" className="primary" onClick={() => requestRegularization()}>
              + New request
            </button>
          </div>
          <Table
            rows={regularizations}
            searchKeys={["date", "requestType", "requestedStatus", "reason", "status"]}
            emptyText="No attendance correction requests yet"
            columns={{
              date: (r) => <span className="whitespace-nowrap">{formatDate(r.date)}</span>,
              requestType: null,
              requested: (r) => (
                <div className="whitespace-nowrap">
                  {badge(r.requestedStatus)}
                  <p className="text-xs mt-1">{r.requestedCheckIn || "—"} – {r.requestedCheckOut || "—"}</p>
                </div>
              ),
              reason: (r) => (
                <div>
                  <div>{r.reason}</div>
                  {r.feedback && <p className="text-xs mt-1">Admin: {r.feedback}</p>}
                </div>
              ),
              status: (r) => (
                <div>
                  {badge(r.status)}
                  {r.decidedAt && <p className="text-xs mt-1 whitespace-nowrap">{formatDateTime(r.decidedAt)}</p>}
                </div>
              ),
            }}
          />
        </>
      )}
    </>
  )
}
