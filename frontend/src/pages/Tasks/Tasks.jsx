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
          {stages.map((status) => {
            const items = rows.filter((r) => r.status === status)
            return (
              <section key={status} className="panel space-y-3">
                <div className="row">
                  <h2>{status}</h2>
                  <p>{items.length}</p>
                </div>
                {!items.length && <p className="py-4 text-center">No tasks</p>}
                {items.map((r) => (
                  <article key={r._id} className="border border-neutral-400/20 rounded-xl p-4 space-y-2 interactive-card">
                    {badge(r.priority)}
                    <h2>{r.title}</h2>
                    <p className="whitespace-pre-line">{r.description}</p>
                    <p>{r.employee?.name}</p>
                    <p>{deadline(r)}</p>
                    {r.remarks && <p className="whitespace-pre-line">{r.remarks}</p>}
                    <div className="flex">{actions(r)}</div>
                  </article>
                ))}
              </section>
            )
          })}
        </div>
      ) : (
        <Table
          rows={rows}
          emptyText="No tasks assigned yet"
          columns={{
            title: null,
            description: null,
            ...(admin ? { employee: null } : {}),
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
