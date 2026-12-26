import { useState, useEffect } from "react"
import { FiClock, FiUsers } from "react-icons/fi"
import { leaveEstimate } from "../../utils/leave"
import { leaves, balances } from "../../api/leaveApi"
import { decideLeaveCancel, getBalanceHistory } from "../../api/hrmsApi"
import Table, { badge, formatDate, formatDateTime, person } from "../../components/Table/Table"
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
        {
          action: "Submitted",
          actorName: row.employee?.name || "Employee",
          role: "Employee",
          note: row.reason,
          at: row.createdAt,
        },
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
  const { edit, leaves: rows = [], balances: remaining = [], employees = [], departments = [], today, notify } = props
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
  const pendingCancels = rows.filter(
    (r) => r.status === "Approved" && r.cancelRequest?.status === "Pending",
  )
  const visible =
    filter === "All"
      ? rows
      : filter === "Cancel Requests"
        ? pendingCancels
        : rows.filter((row) => row.status === filter)
  const monthPrefix = utilMonth
  const monthLeaves = rows.filter(
    (r) =>
      r.start <= monthPrefix + "-31" &&
      r.end >= monthPrefix + "-01" &&
      ["Approved", "Pending"].includes(r.status),
  )
  const utilByType = ["Casual Leave", "Sick Leave", "Paid Leave", "Unpaid Leave"].map((type) => ({
    type,
    days: monthLeaves
      .filter((r) => r.status === "Approved" && r.type === type)
      .reduce((s, r) => s + (r.days || 0), 0),
  }))
  const totalUtilDays = utilByType.reduce((s, x) => s + x.days, 0)
  const pendingMonthDays = monthLeaves
    .filter((r) => r.status === "Pending")
    .reduce((s, r) => s + (r.days || 0), 0)
  const activeEmps = employees.filter((e) => e.active)
  const weekAhead = new Date(Date.parse(today) + 7 * 86400000).toISOString().slice(0, 10)
  const offToday = rows.filter((r) => r.status === "Approved" && r.start <= today && r.end >= today)
  const offTodayIds = new Set(offToday.map((r) => String(r.employee?._id || r.employee)))
  const upcomingOff = rows.filter(
    (r) => r.status === "Approved" && r.end >= today && r.start <= weekAhead,
  )
  function decide(row, status) {
    const balance = remaining.find((item) => item.employee?._id === row.employee?._id)
    const available = balance?.[row.type.split(" ")[0].toLowerCase()]
    const others = rows.filter(
      (item) =>
        item.employee?._id !== row.employee?._id &&
        item.status === "Approved" &&
        item.start <= row.end &&
        item.end >= row.start,
    )
    edit({
      note: (
        <div className="space-y-2">
          <strong>{row.type} · {row.days} days</strong>
          <p>{formatDate(row.start)} – {formatDate(row.end)} · {row.leavePolicy || "Calendar days"}</p>
          <p className="break-words">{row.reason}</p>
          {status === "Approved" && available != null && (
            <p>{available < row.days ? "Insufficient balance for approval" :
              "Balance after approval: " + (available - row.days) + " days"}</p>
          )}
          {others.length > 0 && <p>Other approved requests in this period: {others.length}</p>}
        </div>
      ),
      title: status + " · " + (row.employee?.name || "Employee"),
      fields: status === "Rejected" ? ["feedback:textarea:Reason"] : [],
      action: status === "Rejected" ? "Reject" : "Approve",
      submit: (data) => leaves.update(row._id, { status, ...data }),
    })
  }
  function decideCancel(row, status) {
    edit({
      title: (status === "Approved" ? "Approve cancellation" : "Reject cancellation") + " · " + (row.employee?.name || ""),
      note: (
        <div className="space-y-1">
          <strong>{row.type} · {row.days} days ({formatDate(row.start)} – {formatDate(row.end)})</strong>
          <p>Employee reason: {row.cancelRequest?.reason}</p>
          {status === "Approved" && <p>Approving refunds {row.days} day(s) (if paid/casual/sick) and removes linked attendance entries.</p>}
        </div>
      ),
      fields: status === "Rejected" ? ["feedback:textarea:Rejection reason"] : ["feedback:textarea:Note:optional"],
      action: status === "Approved" ? "Approve cancellation" : "Reject cancellation",
      message: status === "Approved" ? "Leave cancelled and balance refunded" : "Cancellation request rejected",
      submit: (data) => decideLeaveCancel(row._id, { status, ...data }),
    })
  }
  return (
    <>
      <div className="tab-strip" role="tablist" aria-label="Leave views">
        <button type="button" role="tab" aria-selected={tab === "requests"} className={tab === "requests" ? "active" : ""} onClick={() => setTab("requests")}>
          Requests
          {(rows.filter((r) => r.status === "Pending").length + pendingCancels.length) > 0 && (
            <span className="tab-count">{rows.filter((r) => r.status === "Pending").length + pendingCancels.length}</span>
          )}
        </button>
        <button type="button" role="tab" aria-selected={tab === "availability"} className={tab === "availability" ? "active" : ""} onClick={() => setTab("availability")}>
          Team availability & utilization
        </button>
        <button type="button" role="tab" aria-selected={tab === "balances"} className={tab === "balances" ? "active" : ""} onClick={() => setTab("balances")}>
          Balances & history
        </button>
      </div>
      {tab === "requests" && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {["All", "Pending", "Cancel Requests", "Approved", "Rejected", "Cancelled"].map((status) => {
              const count =
                status === "All"
                  ? rows.length
                  : status === "Cancel Requests"
                    ? pendingCancels.length
                    : rows.filter((r) => r.status === status).length
              return (
                <button
                  key={status}
                  type="button"
                  aria-pressed={filter === status}
                  className={filter === status ? "primary" : "btn-outline"}
                  onClick={() => setFilter(status)}
                >
                  {status} · {count}
                </button>
              )
            })}
          </div>
          <Table
            key={filter}
            rows={visible}
            emptyText={filter === "All" ? "No leave requests yet" : "No matching requests"}
            stickyActions
            columns={{
              employee: null,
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
                      title: "Leave timeline · " + (r.employee?.name || ""),
                      content: <LeaveTimeline row={r} />,
                    })
                  }
                >
                  <FiClock /> Timeline
                </button>
                {r.status === "Pending" && (
                  <>
                    <button type="button" className="btn-success" onClick={() => decide(r, "Approved")}>
                      Approve
                    </button>
                    <button type="button" className="btn-danger" onClick={() => decide(r, "Rejected")}>
                      Reject
                    </button>
                  </>
                )}
                {r.status === "Approved" && r.cancelRequest?.status === "Pending" && (
                  <>
                    <button type="button" className="btn-success" onClick={() => decideCancel(r, "Approved")}>
                      Approve cancel
                    </button>
                    <button type="button" className="btn-danger" onClick={() => decideCancel(r, "Rejected")}>
                      Keep leave
                    </button>
                  </>
                )}
              </>
            )}
          />
        </>
      )}
      {tab === "availability" && (
        <div className="grid gap-5">
          <div className="tools">
            <label className="flex items-center gap-2">
              <span className="whitespace-nowrap">Utilization month</span>
              <input type="month" value={utilMonth} onChange={(e) => e.target.value && setUtilMonth(e.target.value)} />
            </label>
          </div>
          <div className="salary-summary">
            <div className="salary-stat paid">
              <span>Available today</span>
              <strong>{Math.max(0, activeEmps.length - offTodayIds.size)}/{activeEmps.length}</strong>
              <p>{offTodayIds.size} on approved leave</p>
            </div>
            <div className="salary-stat">
              <span>Approved days ({utilMonth})</span>
              <strong>{totalUtilDays}</strong>
              <p>{monthLeaves.filter((r) => r.status === "Approved").length} approved request(s)</p>
            </div>
            <div className="salary-stat pending">
              <span>Pending days ({utilMonth})</span>
              <strong>{pendingMonthDays}</strong>
              <p>{monthLeaves.filter((r) => r.status === "Pending").length} awaiting review</p>
            </div>
          </div>
          <div className="pairs">
            <section className="panel">
              <h2 className="mb-3 flex items-center gap-2"><FiUsers /> Department availability today</h2>
              <div className="grid gap-3">
                {departments.map((d) => {
                  const members = activeEmps.filter((e) => e.department?._id === d._id)
                  const away = members.filter((e) => offTodayIds.has(String(e._id))).length
                  const pct = members.length ? Math.round(((members.length - away) / members.length) * 100) : 100
                  return (
                    <div key={d._id}>
                      <div className="row text-sm mb-1">
                        <span>{d.name}</span>
                        <span><strong>{members.length - away}/{members.length}</strong> available ({away} off)</span>
                      </div>
                      <div className="track">
                        <div style={{ width: pct + "%", background: away > 0 ? "#ffaf70" : "#10b981" }} />
                      </div>
                    </div>
                  )
                })}
                {!departments.length && <p>No departments configured.</p>}
              </div>
            </section>
            <section className="panel">
              <h2 className="mb-3">Monthly leave utilization by type</h2>
              <div className="grid gap-3">
                {utilByType.map((item) => {
                  const pct = totalUtilDays ? Math.round((item.days / totalUtilDays) * 100) : 0
                  return (
                    <div key={item.type}>
                      <div className="row text-sm mb-1">
                        <span>{item.type}</span>
                        <span><strong>{item.days}d</strong> ({pct}%)</span>
                      </div>
                      <div className="track">
                        <div style={{ width: pct + "%", background: "var(--brand)" }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          </div>
          <section className="panel">
            <h2 className="mb-3">On leave today & next 7 days</h2>
            {!upcomingOff.length ? (
              <p>Everyone is available over the next 7 days.</p>
            ) : (
              <div className="detail-list">
                {upcomingOff.map((r) => (
                  <div className="detail-row" key={r._id}>
                    {r.employee ? person(r.employee) : <strong>Employee</strong>}
                    <div className="detail-row-meta">
                      <div>{r.type} · {r.days}d</div>
                      <p>{formatDate(r.start)} – {formatDate(r.end)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
      {tab === "balances" && (
        <div className="grid gap-5">
          <h2>Remaining days</h2>
          <Table
            rows={remaining}
            columns={{ employee: null, casual: null, sick: null, paid: null }}
            actions={(r) => (
              <button
                type="button"
                className="btn-outline"
                onClick={() =>
                  edit({
                    title: "Leave balance · " + (r.employee?.name || ""),
                    initial: r,
                    fields: ["casual:number", "sick:number", "paid:number", "reason:textarea:Adjustment reason:optional"],
                    numberMax: 365,
                    validate: (data) => {
                      for (const k of ["casual", "sick", "paid"]) {
                        const v = Number(data[k])
                        if (!Number.isInteger(v) || v < 0 || v > 365)
                          return "Balances must be whole days between 0 and 365"
                      }
                      return ""
                    },
                    submit: (data) =>
                      balances.update(r.employee._id, {
                        casual: Number(data.casual),
                        sick: Number(data.sick),
                        paid: Number(data.paid),
                        ...(data.reason ? { reason: data.reason } : {}),
                      }),
                  })
                }
              >
                Adjust
              </button>
            )}
          />
          <h2>Balance adjustment history</h2>
          {loadingHist ? (
            <section className="panel"><span className="skeleton h-16" /></section>
          ) : (
            <Table
              rows={balHistory}
              searchKeys={["employee", "source", "actorName", "reason"]}
              emptyText="No balance adjustments recorded yet"
              columns={{
                date: (h) => <span className="whitespace-nowrap">{formatDateTime(h.createdAt)}</span>,
                employee: (h) => h.employee?.name || "—",
                source: (h) => badge(h.source),
                changes: (h) => (
                  <div className="flex flex-wrap gap-1 text-xs">
                    {["casual", "sick", "paid"].map((k) =>
                      h.before?.[k] !== h.after?.[k] ? (
                        <span key={k} className="audit-diff">
                          {k}: {h.before?.[k]} → {h.after?.[k]}
                        </span>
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
