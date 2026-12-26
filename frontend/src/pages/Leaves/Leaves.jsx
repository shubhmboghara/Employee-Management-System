import { leaves, balances } from "../../api/leaveApi"
import Table, { badge, formatDate } from "../../components/Table/Table"
export const applyLeave = (edit, remaining, today) => {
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
    validate: (data) => {
      if (today && data.start < today) return "Start date cannot be in the past"
      return data.end < data.start ? "End date must be on or after start date" : ""
    },
    action: "Submit request",
    submit: leaves.create,
  })
}
export default function Leaves({ admin, edit, leaves: rows, balances: remaining, today }) {
  function decide(row, status) {
    edit({
      title: status + " · " + (row.employee?.name || "Employee"),
      fields: status === "Rejected" ? ["feedback:textarea:Reason"] : [],
      action: status === "Rejected" ? "Reject" : status === "Approved" ? "Approve" : "Confirm",
      submit: (data) => leaves.update(row._id, { status, ...data }),
    })
  }
  return (
    <>
      <div className="row">
        <h2>Requests</h2>
        {!admin && (
          <button
            type="button"
            className="primary"
            onClick={() => applyLeave(edit, remaining, today)}
          >
            + Apply leave
          </button>
        )}
      </div>
      <Table
        rows={rows}
        emptyText="No leave requests yet"
        stickyActions={admin}
        columns={{
          ...(admin ? { employee: null } : {}),
          type: null,
          start: (r) => <span className="whitespace-nowrap">{formatDate(r.start)}</span>,
          end: (r) => <span className="whitespace-nowrap">{formatDate(r.end)}</span>,
          days: null,
          status: (r) => badge(r.status),
          reason: null,
          feedback: null,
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
    </>
  )
}
