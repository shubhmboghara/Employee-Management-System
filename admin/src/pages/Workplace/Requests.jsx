import { FiInbox } from "react-icons/fi"
import { useLocation } from "react-router-dom"
import { useState } from "react"
import { requests } from "../../api/workplaceApi"
import Table, { formatDate, badge, person } from "../../components/Table/Table"

const types = ["Work from home", "Early checkout", "Equipment", "Profile correction"]

export default function Requests({ requests: rows = [], admin, edit, today, user }) {
  const { state } = useLocation()
  const [filter, select] = useState(state?.priority === "Employee requests" ? "Pending" : "All")
  const visible = filter === "All" ? rows : rows.filter(r => r.status === filter)
  function create(kind = types[0]) {
    edit({
      title: "New request",
      initial: { date: today, kind },
      fields: [
        ["kind", types, "Request type"],
        "date:date:Requested date",
        "reason:textarea:What do you need?",
      ],
      validate: data => data.date < today ? "Choose today or a future date" :
        !data.reason.trim() ? "Enter a reason" : "",
      submit: requests.create,
    })
  }
  function decide(row, status) {
    edit({
      title: { Approved: "Approve request", Rejected: "Reject request", Cancelled: "Cancel request?" }[status],
      note: row.kind + " · " + formatDate(row.date) + " · " + row.reason,
      fields: admin ? ["response:textarea:Reply to employee"] : [],
      action: { Approved: "Approve", Rejected: "Reject", Cancelled: "Cancel request" }[status],
      submit: data => requests.update(row._id, { ...data, status }),
    })
  }
  if (!rows.length) {
    return (
      <section className="panel flex flex-col items-center gap-3 py-10 text-center">
        <FiInbox aria-hidden="true" className="size-12 rounded-xl bg-[var(--tint)] p-3 text-[var(--brand)]" />
        <h2>{admin ? "No employee requests yet" : "What do you need?"}</h2>
        <p className="max-w-md">
          {admin
            ? "When employees submit a request, you can review the reason, approve or reject it and send a reply here."
            : "Choose a request type to get started. You can track the decision and read the reply here."}
        </p>
        {admin ? (
          <ul className="mt-2 flex flex-wrap justify-center gap-2">
            {types.map(kind => <li key={kind} className="rounded-lg bg-[var(--tint)] px-3 py-2 text-sm">{kind}</li>)}
          </ul>
        ) : (
          <div className="mt-2 grid w-full max-w-md gap-2 sm:grid-cols-2">
            {types.map(kind => (
              <button type="button" key={kind} className="btn-outline" onClick={() => create(kind)}>{kind}</button>
            ))}
          </div>
        )}
      </section>
    )
  }
  return (
    <>
      <div className="row flex-wrap">
        <p>Track approvals here. Attendance and profile changes are handled separately.</p>
        {!admin && <button type="button" className="primary" onClick={() => create()}>+ New request</button>}
      </div>
      <div className="request-states" role="group" aria-label="Request status">
        {["All", "Pending", "Approved", "Rejected", "Cancelled"].map(status => (
          <button type="button" key={status} aria-pressed={filter === status} onClick={() => select(status)}>
            {status}<strong>{status === "All" ? rows.length : rows.filter(r => r.status === status).length}</strong>
          </button>
        ))}
      </div>
      <Table
        key={filter}
        rows={visible}
        searchKeys={["employee", "kind", "reason", "status", "reviewer", "response"]}
        emptyText={filter === "All" ? "No requests yet" : "No " + filter.toLowerCase() + " requests"}
        columns={{
          ...(admin ? { employee: (row) => person(row.employee) } : {}),
          kind: (row) => <span className="whitespace-nowrap">{row.kind}</span>,
          date: (row) => <span className="whitespace-nowrap">{formatDate(row.date)}</span>,
          reason: null,
          status: (row) => badge(row.status),
          decision: (row) =>
            row.reviewer || row.response ? (
              <div className="min-w-0">
                {row.response && <div>{row.response}</div>}
                {row.reviewer && <p className="text-[11.5px] mt-0.5">{row.reviewer}</p>}
              </div>
            ) : (
              "—"
            ),
        }}
        actions={(row) =>
          row.status === "Pending" &&
          (admin
            ? row.employee?._id !== user._id && (
                <>
                  <button type="button" className="btn-success" onClick={() => decide(row, "Approved")}>
                    Approve
                  </button>
                  <button type="button" className="btn-danger" onClick={() => decide(row, "Rejected")}>
                    Reject
                  </button>
                </>
              )
            : (
              <button type="button" className="btn-outline" onClick={() => decide(row, "Cancelled")}>
                Cancel request
              </button>
            ))
        }
      />
    </>
  )
}
