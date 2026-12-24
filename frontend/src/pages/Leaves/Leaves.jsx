import { leaves, balances } from "../../api/leaveApi"
import Table, { badge } from "../../components/Table/Table"
export const applyLeave = (edit) =>
  edit({
    title: "Apply for leave",
    fields: [
      ["type", ["Casual Leave", "Sick Leave", "Paid Leave", "Unpaid Leave"]],
      "start:date",
      "end:date",
      "reason:textarea",
    ],
    action: "Submit request",
    submit: leaves.create,
  })
export default function Leaves({ admin, edit, leaves: rows, balances: remaining }) {
  function decide(row, status) {
    edit({
      title: status + " · " + row.employee.name,
      fields: status === "Rejected" ? ["feedback:textarea:Reason"] : [],
      action: "Confirm",
      submit: (data) => leaves.update(row._id, { status, ...data }),
    })
  }
  return (
    <>
      <div className="row">
        <h2>Requests</h2>
        {!admin && (
          <button className="primary" onClick={() => applyLeave(edit)}>
            + Apply leave
          </button>
        )}
      </div>
      <Table
        rows={rows}
        columns={{
          ...(admin ? { employee: null } : {}),
          type: null,
          start: null,
          end: null,
          days: null,
          status: (r) => badge(r.status),
          reason: null,
          feedback: null,
        }}
        actions={(r) =>
          r.status === "Pending" &&
          (admin ? (
            <>
              <button onClick={() => decide(r, "Approved")}>Approve</button>
              <button onClick={() => decide(r, "Rejected")}>Reject</button>
            </>
          ) : (
            <button onClick={() => decide(r, "Cancelled")}>Cancel</button>
          ))
        }
      />
      <h2>Remaining days</h2>
      <Table
        rows={remaining}
        columns={{ employee: null, casual: null, sick: null, paid: null }}
        actions={
          admin
            ? (r) => (
                <button
                  onClick={() =>
                    edit({
                      title: "Leave balance",
                      initial: r,
                      fields: ["casual:number", "sick:number", "paid:number"],
                      submit: (data) => balances.update(r.employee._id, data),
                    })
                  }
                >
                  Adjust
                </button>
              )
            : null
        }
      />
    </>
  )
}
