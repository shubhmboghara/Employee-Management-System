import { useState } from "react"
import { salaries, downloadSlip } from "../../api/salaryApi"
import Table, { inr, badge, formatDate } from "../../components/Table/Table"
export default function Salary({ admin, employees, salary, edit, notify }) {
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
    edit({
      title: "Generate salary",
      fields: [
        ["employee", employees.filter((e) => e.active)],
        "month:month",
        "allowances:number",
        "bonus:number",
        "deductions:number",
      ],
      initial: { allowances: 0, bonus: 0, deductions: 0 },
      action: "Generate",
      submit: salaries.create,
    })
  }
  return (
    <>
      {admin && (
        <div className="tools">
          <button className="primary" onClick={generate}>
            + Generate salary
          </button>
        </div>
      )}
      <Table
        rows={salary}
        emptyText="No salary records yet"
        columns={{
          month: (r) => <span className="whitespace-nowrap">{r.month}</span>,
          ...(admin ? { name: null } : {}),
          ...Object.fromEntries(
            ["basicSalary", "allowances", "bonus", "gross", "deductions", "net"].map((k) => [
              k,
              (r) => inr(r[k]),
            ]),
          ),
          status: (r) => badge(r.status),
          paidAt: (r) => (r.paidAt ? formatDate(r.paidAt) : "—"),
        }}
        actions={(row) => (
          <>
            <button disabled={downloading === row._id} onClick={() => slip(row)}>
              {downloading === row._id ? "Downloading…" : "PDF slip"}
            </button>
            {admin && row.status !== "Paid" && (
              <button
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
