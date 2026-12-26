import { useState } from "react"
import { FiDownload } from "react-icons/fi"
import { salaries, downloadSlip } from "../../api/salaryApi"
import Table, { Details, inr, badge, formatDate, formatMonth } from "../../components/Table/Table"
export default function Salary({ admin, employees, salary, edit, notify, title, today }) {
  const [downloading, setDownloading] = useState("")
  async function slip(row) {
    setDownloading(row._id)
    try {
      await downloadSlip(row, notify)
    } finally {
      setDownloading("")
    }
  }
  function generate() {
    const active = (employees || []).filter((e) => e.active)
    edit({
      title: "Generate salary",
      fields: [
        ["employee", active],
        "month:month",
        "allowances:number:Allowances:optional",
        "bonus:number:Bonus:optional",
        "deductions:number:Deductions:optional",
      ],
      initial: { allowances: 0, bonus: 0, deductions: 0 },
      validate: (data) => {
        const emp = active.find((e) => e._id === data.employee)
        if (!emp) return "Select an employee"
        if (today && data.month > today.slice(0, 7)) return "Cannot generate salary for a future month"
        if (emp.joiningDate && data.month < emp.joiningDate.slice(0, 7))
          return "Month precedes joining date"
        const gross = (emp.basicSalary || 0) + Number(data.allowances || 0) + Number(data.bonus || 0)
        if (gross > 1e9) return "Gross salary exceeds maximum allowed amount"
        if (Number(data.deductions || 0) > gross) return "Deductions exceed gross salary"
        return ""
      },
      renderFooter: (data) => {
        const emp = active.find((e) => e._id === data.employee)
        const basic = emp?.basicSalary || 0
        const allow = Number(data.allowances || 0)
        const bonus = Number(data.bonus || 0)
        const ded = Number(data.deductions || 0)
        const gross = basic + allow + bonus
        const net = gross - ded
        return (
          <div className="note-box flex flex-wrap justify-between gap-2">
            <span>Basic: <strong>{inr(basic)}</strong></span>
            <span>Gross: <strong>{inr(gross)}</strong></span>
            <span>Net: <strong>{inr(net)}</strong></span>
          </div>
        )
      },
      action: "Generate",
      submit: (data) =>
        salaries.create({
          ...data,
          allowances: Number(data.allowances || 0),
          bonus: Number(data.bonus || 0),
          deductions: Number(data.deductions || 0),
        }),
    })
  }
  return (
    <>
      {admin && (
        <div className="page-head">
          <h1>{title || "Salary Management"}</h1>
          <button type="button" className="primary" onClick={generate}>
            + Generate salary
          </button>
        </div>
      )}
      <Table
        rows={salary}
        stickyActions
        searchKeys={["month", "employeeId", "name", "status"]}
        emptyText="No salary records yet"
        columns={{
          month: (r) => <span className="whitespace-nowrap">{formatMonth(r.month)}</span>,
          ...(admin
            ? {
                employeeId: (r) => <span className="whitespace-nowrap">{r.employeeId}</span>,
                name: (r) => <span className="whitespace-nowrap">{r.name}</span>,
              }
            : {}),
          basicSalary: (r) => <span className="whitespace-nowrap">{inr(r.basicSalary)}</span>,
          ...(admin
            ? {}
            : {
                allowances: (r) => inr(r.allowances),
                bonus: (r) => inr(r.bonus),
                deductions: (r) => inr(r.deductions),
              }),
          gross: (r) => <span className="whitespace-nowrap">{inr(r.gross)}</span>,
          net: (r) => <strong className="whitespace-nowrap">{inr(r.net)}</strong>,
          status: (r) => badge(r.status),
          paidAt: (r) => (
            <span className="whitespace-nowrap">{r.paidAt ? formatDate(r.paidAt) : "—"}</span>
          ),
        }}
        actions={(row) => (
          <>
            {admin && (
              <button
                type="button"
                className="btn-outline"
                onClick={() =>
                  edit({
                    title: row.name + " · " + formatMonth(row.month),
                    content: (
                      <Details
                        record={{
                          employeeId: row.employeeId,
                          name: row.name,
                          month: formatMonth(row.month),
                          basicSalary: row.basicSalary,
                          allowances: inr(row.allowances),
                          bonus: inr(row.bonus),
                          gross: inr(row.gross),
                          deductions: inr(row.deductions),
                          net: inr(row.net),
                          status: row.status,
                          paidAt: row.paidAt ? formatDate(row.paidAt) : "—",
                        }}
                      />
                    ),
                  })
                }
              >
                View
              </button>
            )}
            <button
              type="button"
              className="btn-outline"
              disabled={downloading === row._id}
              onClick={() => slip(row)}
            >
              <FiDownload /> {downloading === row._id ? "Saving…" : "PDF slip"}
            </button>
            {admin && row.status !== "Paid" && (
              <button
                type="button"
                className="btn-success"
                onClick={() =>
                  edit({
                    title: "Mark " + row.name + " as paid?",
                    action: "Mark paid",
                    submit: () => salaries.update(row._id, {}),
                  })
                }
              >
                Mark paid
              </button>
            )}
          </>
        )}
      />
    </>
  )
}
