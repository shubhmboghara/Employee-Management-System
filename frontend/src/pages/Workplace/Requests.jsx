import { requests } from "../../api/workplaceApi"
import Table, { formatDate, badge, person } from "../../components/Table/Table"

export default function Requests({ requests: rows = [], admin, edit, today, user }) {
  const pending = rows.filter(r => r.status === "Pending").length
  function create() {
    edit({
      title: "New request",
      initial: { date: today },
      fields: [
        ["kind", ["Work from home", "Early checkout", "Equipment", "Profile correction"], "Request type"],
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
  return (
    <>
      <div className="row flex-wrap">
        <p>{pending} pending · Decisions are recorded here. Attendance and profile edits are handled separately.</p>
        {!admin && <button className="primary" onClick={create}>+ New request</button>}
      </div>
      <Table rows={rows} emptyText="No requests yet" columns={{
        ...(admin ? { employee: row => person(row.employee) } : {}),
        kind: null, date: row => formatDate(row.date), reason: null,
        status: row => badge(row.status), reviewer: null, response: null,
      }} actions={row => row.status === "Pending" && (admin
        ? row.employee?._id !== user._id && <>
            <button className="btn-success" onClick={() => decide(row, "Approved")}>Approve</button>
            <button className="btn-danger" onClick={() => decide(row, "Rejected")}>Reject</button>
          </>
        : <button className="btn-outline" onClick={() => decide(row, "Cancelled")}>Cancel request</button>
      )} />
    </>
  )
}
