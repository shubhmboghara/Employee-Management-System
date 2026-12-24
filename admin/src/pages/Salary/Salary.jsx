import { salaries, downloadSlip } from "../../api/salaryApi"
import Table, { inr, badge } from "../../components/Table/Table"
export default function Salary({ admin, employees, salary, edit, notify }) {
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
        columns={{
          month: null,
          name: null,
          ...Object.fromEntries(
            ["basicSalary", "allowances", "bonus", "gross", "deductions", "net"].map((k) => [
              k,
              (r) => inr(r[k]),
            ]),
          ),
          status: (r) => badge(r.status),
          paidAt: (r) => (r.paidAt ? new Date(r.paidAt).toLocaleDateString("en-IN") : "—"),
        }}
        actions={(row) => (
          <>
            <button onClick={() => downloadSlip(row, notify)}>PDF slip</button>
            {admin && !row.paidAt && (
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
