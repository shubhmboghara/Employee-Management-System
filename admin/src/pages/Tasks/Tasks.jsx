import { useState } from "react"
import { tasks } from "../../api/taskApi"
import Table, { badge } from "../../components/Table/Table"
export const stages = ["Pending", "In Progress", "Completed"]
export default function Tasks({ admin, employees, tasks: rows, today, edit }) {
  const [board, toggle] = useState(false)
  function form(row) {
    const fields = admin
      ? [
          "title",
          "description:textarea",
          ["employee", employees.filter((e) => e.active)],
          "deadline:date",
          ["priority", ["Low", "Medium", "High", "Urgent"]],
        ]
      : []
    if (row) fields.push(["status", stages], "remarks:textarea:Progress remarks:optional")
    edit({
      title: row ? "Update task" : "Assign task",
      initial: row,
      fields,
      submit: (data) => (row ? tasks.update(row._id, data) : tasks.create(data)),
    })
  }
  const deadline = (r) => (
    <>
      {r.deadline} {r.deadline < today && r.status !== "Completed" && badge("Overdue")}
    </>
  )
  const actions = (r) => (
    <>
      <button onClick={() => form(r)}>{admin ? "Edit" : "Update"}</button>
      {admin && (
        <button
          onClick={() =>
            edit({ title: "Delete task?", action: "Delete", submit: () => tasks.remove(r._id) })
          }
        >
          Delete
        </button>
      )}
    </>
  )
  return (
    <>
      <div className="tools">
        <button onClick={() => toggle(!board)}>{board ? "List view" : "Kanban board"}</button>
        {admin && (
          <button className="primary" onClick={() => form()}>
            + Assign task
          </button>
        )}
      </div>
      {board ? (
        <div className="grid md:grid-cols-3 gap-4">
          {stages.map((status) => (
            <div key={status} className="space-y-3">
              <h2>{status}</h2>
              {rows
                .filter((r) => r.status === status)
                .map((r) => (
                  <section key={r._id} className="panel interactive-card">
                    {badge(r.priority)}
                    <h2>{r.title}</h2>
                    <p>{r.description}</p>
                    {r.employee.name}
                    <p>{deadline(r)}</p>
                    {r.remarks}
                    <div className="flex">{actions(r)}</div>
                  </section>
                ))}
            </div>
          ))}
        </div>
      ) : (
        <Table
          rows={rows}
          columns={{
            title: null,
            description: null,
            employee: null,
            deadline,
            priority: (r) => badge(r.priority),
            status: (r) => badge(r.status),
            remarks: null,
          }}
          actions={actions}
        />
      )}
    </>
  )
}
