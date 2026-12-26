import { useState, useEffect } from "react"
import { FiClock } from "react-icons/fi"
import { leaveEstimate } from "../../utils/leave"
import { leaves } from "../../api/leaveApi"
import { requestLeaveCancel, getBalanceHistory } from "../../api/hrmsApi"
import Table, { badge, formatDate, formatDateTime } from "../../components/Table/Table"
export const applyLeave = (props) => {
  const { edit, balances: remaining, today, settings } = props
  const bal = remaining?.[0]
  return edit({
    title: "Apply for leave",
    note: bal
      ? "Remaining balance — Casual: " + bal.casual + " · Sick: " + bal.sick + " · Paid: " + bal.paid
      : undefined,
    fields: [
      ["type", ["Casual Leave", "Sick Leave", "Paid Leave", "Unpaid Leave"]],
      "start:date",
      "end:date",
      "reason:textarea",
    ],
    minDate: today,
    renderFooter: (data) => {
      const { days, excluded, available, error } = leaveEstimate(data, props)
      return (
        <div className="note-box space-y-1" aria-live="polite">
          <strong>{settings.leavePolicy || "Calendar days"}</strong>
          {error ? <p>{error}</p> : !days ? <p>Select dates to preview your request.</p> : (
            <>
              <p>{days} requested · {excluded} excluded</p>
              {available != null && (
                <p>{available < days
                  ? "Insufficient balance for approval. Consider unpaid leave."
                  : (available - days) + " days remaining after approval"}</p>
              )}
              {data.type === "Unpaid Leave" && <p>No leave balance deduction</p>}
            </>
          )}
        </div>
      )
    },
    validate: (data) => leaveEstimate(data, props).error,
    action: "Submit request",
    submit: (data) => leaves.create({ ...data, expectedDays: leaveEstimate(data, props).days }),
  })
}
function LeaveTimeline({ row }) {
  const events = row.timeline?.length
    ? row.timeline
    : [
        { action: "Submitted", actorName: "You", role: "Employee", note: row.reason, at: row.createdAt },
        ...(row.status !== "Pending"
          ? [{ action: row.status, actorName: "Admin", role: "Admin", note: row.feedback, at: row.updatedAt }]
          : []),
      ]
  return (
    <div className="grid gap-3">
      <div className="detail-summary">
        <div className="detail-stat"><span>Type</span><strong>{row.type}</strong></div>
        <div className="detail-stat"><span>Days</span><strong>{row.days}</strong></div>
        <div className="detail-stat"><span>Status</span><strong>{row.status}</strong></div>
      </div>
      <div className="timeline">
        {events.map((ev, idx) => (
          <div className="timeline-item" key={idx}>
            <span className="timeline-dot" />
            <div className="grow">
              <div className="row flex-wrap gap-2">
                <strong>{ev.action}</strong>
                <span className="text-xs text-slate-500">{ev.at ? formatDateTime(ev.at) : "—"}</span>
              </div>
              <p className="text-xs">{ev.actorName || "System"}{ev.role ? " · " + ev.role : ""}</p>
              {ev.note && <p className="mt-1">{ev.note}</p>}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
export default function Leaves(props) {
  const { edit, leaves: rows = [], balances: remaining = [], today, notify } = props
  const [tab, setTab] = useState("requests")
  const [filter, setFilter] = useState("All")
  const [utilMonth, setUtilMonth] = useState(today.slice(0, 7))
  const [balHistory, setBalHistory] = useState([])
  const [loadingHist, setLoadingHist] = useState(false)
  useEffect(() => {
    if (tab !== "balances") return
    let active = true
    setLoadingHist(true)
    getBalanceHistory()
      .then((res) => {
        if (active) setBalHistory(res)
      })
      .catch((e) => notify(e.message))
      .finally(() => {
        if (active) setLoadingHist(false)
      })
    return () => {
      active = false
    }
  }, [tab, remaining])
  const visible = filter === "All" ? rows : rows.filter((row) => row.status === filter)
  const usedInMonth = rows
    .filter(
      (r) =>
        r.status === "Approved" && r.start <= utilMonth + "-31" && r.end >= utilMonth + "-01",
    )
    .reduce((s, r) => s + (r.days || 0), 0)
  const bal = remaining[0]
  function cancelPending(row) {
    edit({
      note: (
        <div className="space-y-2">
          <strong>{row.type} · {row.days} days</strong>
          <p>{formatDate(row.start)} – {formatDate(row.end)} · {row.leavePolicy || "Calendar days"}</p>
          <p className="break-words">{row.reason}</p>
        </div>
      ),
      title: "Cancel pending leave?",
      action: "Confirm cancel",
      submit: () => leaves.update(row._id, { status: "Cancelled" }),
    })
  }
  function requestApprovedCancel(row) {
    edit({
      title: "Request cancellation of approved leave",
      note: row.type + " (" + formatDate(row.start) + " – " + formatDate(row.end) + ", " + row.days + "d). An admin must approve this cancellation before your balance is restored.",
      fields: ["reason:textarea:Reason for cancellation"],
      action: "Submit request",
      message: "Cancellation request sent to admin",
      submit: (data) => requestLeaveCancel(row._id, data.reason),
    })
  }
  return (
    <>
      <div className="row flex-wrap gap-3">
        <div className="tab-strip" role="tablist" aria-label="Leave views">
          <button type="button" role="tab" aria-selected={tab === "requests"} className={tab === "requests" ? "active" : ""} onClick={() => setTab("requests")}>
            My requests
          </button>
          <button type="button" role="tab" aria-selected={tab === "balances"} className={tab === "balances" ? "active" : ""} onClick={() => setTab("balances")}>
            Balances & utilization
          </button>
        </div>
        <button type="button" className="primary" onClick={() => applyLeave(props)}>
          + Apply leave
        </button>
      </div>
      {tab === "requests" ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {["All", "Pending", "Approved", "Rejected", "Cancelled"].map((status) => (
              <button
                key={status}
                type="button"
                aria-pressed={filter === status}
                className={filter === status ? "primary" : "btn-outline"}
                onClick={() => setFilter(status)}
              >
                {status} · {status === "All" ? rows.length : rows.filter((r) => r.status === status).length}
              </button>
            ))}
          </div>
          <Table
            key={filter}
            rows={visible}
            emptyText={filter === "All" ? "No leave requests yet" : "No matching requests"}
            columns={{
              type: null,
              start: (r) => <span className="whitespace-nowrap">{formatDate(r.start)}</span>,
              end: (r) => <span className="whitespace-nowrap">{formatDate(r.end)}</span>,
              days: null,
              status: (r) => (
                <div className="space-y-1">
                  {badge(r.status)}
                  {r.cancelRequest?.status === "Pending" && (
                    <div><span className="badge Pending">Cancel pending</span></div>
                  )}
                  {r.cancelRequest?.status === "Rejected" && (
                    <div><span className="badge Rejected">Cancel denied</span></div>
                  )}
                </div>
              ),
              reason: null,
              feedback: null,
            }}
            actions={(r) => (
              <>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() =>
                    edit({
                      title: "Leave timeline · " + r.type,
                      content: <LeaveTimeline row={r} />,
                    })
                  }
                >
                  <FiClock /> Timeline
                </button>
                {r.status === "Pending" && (
                  <button type="button" className="btn-danger" onClick={() => cancelPending(r)}>
                    Cancel
                  </button>
                )}
                {r.status === "Approved" && r.end >= today && r.cancelRequest?.status !== "Pending" && (
                  <button type="button" className="btn-outline" onClick={() => requestApprovedCancel(r)}>
                    Request cancel
                  </button>
                )}
              </>
            )}
          />
        </>
      ) : (
        <div className="grid gap-5">
          <div className="tools">
            <label className="flex items-center gap-2">
              <span className="whitespace-nowrap">Utilization month</span>
              <input type="month" value={utilMonth} onChange={(e) => e.target.value && setUtilMonth(e.target.value)} />
            </label>
          </div>
          <div className="salary-summary">
            <div className="salary-stat"><span>Casual left</span><strong>{bal?.casual ?? 0}</strong><p>days remaining</p></div>
            <div className="salary-stat"><span>Sick left</span><strong>{bal?.sick ?? 0}</strong><p>days remaining</p></div>
            <div className="salary-stat paid"><span>Paid left</span><strong>{bal?.paid ?? 0}</strong><p>{usedInMonth}d approved in {utilMonth}</p></div>
          </div>
          <h2>Balance adjustment history</h2>
          {loadingHist ? (
            <section className="panel"><span className="skeleton h-16" /></section>
          ) : (
            <Table
              rows={balHistory}
              hideSearch
              emptyText="No balance history yet"
              columns={{
                date: (h) => <span className="whitespace-nowrap">{formatDateTime(h.createdAt)}</span>,
                source: (h) => badge(h.source),
                changes: (h) => (
                  <div className="flex flex-wrap gap-1 text-xs">
                    {["casual", "sick", "paid"].map((k) =>
                      h.before?.[k] !== h.after?.[k] ? (
                        <span key={k} className="audit-diff">{k}: {h.before?.[k]} → {h.after?.[k]}</span>
                      ) : null,
                    )}
                  </div>
                ),
                reason: null,
                actorName: null,
              }}
            />
          )}
        </div>
      )}
    </>
  )
}
