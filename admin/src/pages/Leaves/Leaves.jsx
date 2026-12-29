import { useLocation } from "react-router-dom"
import { useState } from "react"
import { leaveEstimate } from "../../utils/leave"
import { leaves, balances } from "../../api/leaveApi"
import Table, { badge, formatDate } from "../../components/Table/Table"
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
export default function Leaves(props) {
  const { admin, edit, leaves: rows, balances: remaining } = props
  const { state } = useLocation()
  const [filter, setFilter] = useState(state?.priority === "Leave approvals" ? "Pending" : "All")
  const visible = filter === "All" ? rows : rows.filter((row) => row.status === filter)
  function decide(row, status) {
    const balance = remaining.find((item) => item.employee?._id === row.employee?._id)
    const available = balance?.[row.type.split(" ")[0].toLowerCase()]
    const others = admin ? rows.filter((item) =>
      item.employee?._id !== row.employee?._id && item.status === "Approved" &&
      item.start <= row.end && item.end >= row.start) : []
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
      action: status === "Rejected" ? "Reject" : status === "Approved" ? "Approve" : "Confirm",
      submit: (data) => leaves.update(row._id, { status, ...data }),
    })
  }
  return (
    <>
      {!admin && (
        <section className="panel leave-balance">
          <div className="row flex-wrap">
            <h2>Available leave</h2>
            <button type="button" className="primary" onClick={() => applyLeave(props)}>+ Apply leave</button>
          </div>
          <div className="leave-days">
            {["Casual", "Sick", "Paid"].map(kind => {
              const days = remaining[0]?.[kind.toLowerCase()]
              return <div key={kind}>
                <p>{kind}</p>
                <strong>{days ?? "—"}</strong> {days === 1 ? "day" : "days"}
              </div>
            })}
          </div>
        </section>
      )}
      <div className="leave-history">
        <h2>{admin ? "Leave requests" : "My requests"}</h2>
        <div className="status-tabs" role="group" aria-label="Leave status">
          {["All", "Pending", "Approved", "Rejected", "Cancelled"].map(status => (
            <button type="button" key={status} aria-pressed={filter === status} onClick={() => setFilter(status)}>
              {status}<span>{status === "All" ? rows.length : rows.filter(r => r.status === status).length}</span>
            </button>
          ))}
        </div>
      </div>
      <Table
        key={filter}
        rows={visible}
        emptyText={filter === "All" ? "No leave requests yet" : "No matching requests"}
        searchKeys={["employee", "type", "status", "reason", "feedback"]}
        sortValues={{ period: (r) => r.start }}
        columns={{
          ...(admin ? { employee: null } : {}),
          type: null,
          period: (r) => (
            <span className="whitespace-nowrap">
              {formatDate(r.start)}
              {r.end && r.end !== r.start ? " – " + formatDate(r.end) : ""}
            </span>
          ),
          days: (r) => <span className="tabular-nums">{r.days}</span>,
          status: (r) => badge(r.status),
          reason: (r) => (
            <div className="min-w-0">
              <div>{r.reason || "—"}</div>
              {r.feedback && (
                <p className="text-[11.5px] mt-0.5">Note: {r.feedback}</p>
              )}
            </div>
          ),
        }}
        actions={(r) =>
          r.status === "Pending" ? (
            admin ? (
              <>
                <button type="button" className="btn-success" onClick={() => decide(r, "Approved")}>
                  Approve
                </button>
                <button type="button" className="btn-danger" onClick={() => decide(r, "Rejected")}>
                  Reject
                </button>
              </>
            ) : (
              <button type="button" className="btn-danger" onClick={() => decide(r, "Cancelled")}>
                Cancel
              </button>
            )
          ) : null
        }
      />
      {admin && <>
      <h2>Remaining days</h2>
      <Table
        rows={remaining}
        hideSearch={!admin}
        columns={{ ...(admin ? { employee: null } : {}), casual: null, sick: null, paid: null }}
        actions={
          admin
            ? (r) => (
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() =>
                    edit({
                      title: "Leave balance · " + (r.employee?.name || ""),
                      initial: r,
                      fields: ["casual:number", "sick:number", "paid:number"],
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
                        }),
                    })
                  }
                >
                  Adjust
                </button>
              )
            : null
        }
      />
      </>}
    </>
  )
}
