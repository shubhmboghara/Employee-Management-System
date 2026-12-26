import { useState } from "react"
import { FiCalendar, FiColumns, FiList, FiSearch, FiChevronRight } from "react-icons/fi"
import "./Tasks.css"
import { tasks } from "../../api/taskApi"
import Table, { badge, formatDate } from "../../components/Table/Table"
export const stages = ["Pending", "In Progress", "Completed"]
export default function Tasks({ admin, employees, tasks: rows, today, edit, title }) {
  const [view, setView] = useState("Deadlines")
  const [filter, setFilter] = useState("All")
  const [priority, setPriority] = useState("")
  const [query, setQuery] = useState("")
  const nextWeek = new Date(Date.parse(today) + 7 * 86400000).toISOString().slice(0, 10)
  const bucket = (task) => {
    if (task.status === "Completed") return "Completed"
    if (task.deadline < today) return "Overdue"
    if (task.deadline === today) return "Today"
    return task.deadline <= nextWeek ? "Next 7 days" : "Later"
  }
  const matches = rows.filter((task) => {
    const fields = [task.title, task.description, task.employee?.name, task.employee?.employeeId,
      task.status, task.remarks, task.deadline, task.priority]
    return (!priority || task.priority === priority) &&
      fields.join(" ").toLowerCase().includes(query.trim().toLowerCase())
  })
  const groups = ["Overdue", "Today", "Next 7 days", "Later", "Completed"]
    .map((name) => ({
      name,
      items: matches.filter((task) => bucket(task) === name)
        .sort((a, b) => name === "Completed" ? b.deadline.localeCompare(a.deadline)
          : a.deadline.localeCompare(b.deadline)),
    }))
  const visible = groups.filter((group) => filter === "All" || group.name === filter)
  const filtered = visible.flatMap((group) => group.items)
  function clear() {
    setQuery("")
    setPriority("")
    setFilter("All")
  }
  function form(row) {
    const assignable = admin
      ? (employees || []).filter(
          (e) => e.active || (row && e._id === row.employee?._id),
        )
      : []
    const fields = admin
      ? [
          "title",
          "description:textarea",
          ["employee", assignable],
          "deadline:date",
          ["priority", ["Low", "Medium", "High", "Urgent"]],
        ]
      : []
    if (row) fields.push(["status", stages], "remarks:textarea:Progress remarks:optional")
    edit({
      title: row ? "Update task" : "Assign task",
      initial: row,
      note: row && !admin ? row.title + " · Due " + formatDate(row.deadline) : undefined,
      fields,
      submit: (data) => (row ? tasks.update(row._id, data) : tasks.create(data)),
    })
  }
  const deadline = (r) => (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      {formatDate(r.deadline)}{" "}
      {r.deadline < today && r.status !== "Completed" && badge("Overdue")}
    </span>
  )
  const actions = (r) => (
    <>
      <button type="button" className="btn-outline" onClick={() => form(r)}>
        {admin ? "Edit" : "Update"}
      </button>
      {admin && (
        <button
          type="button"
          className="btn-danger"
          onClick={() =>
            edit({ title: "Delete task?", note: r.title, action: "Delete", submit: () => tasks.remove(r._id) })
          }
        >
          Delete
        </button>
      )}
    </>
  )
  function details(task) {
    edit({
      title: task.title,
      content: (
        <div className="task-detail">
          <div className="flex gap-2">{badge(task.status)} {badge(task.priority)}</div>
          <p>{task.description || "No description"}</p>
          <dl>
            <div className="row"><dt>Assigned to</dt><dd>{task.employee?.name || "—"}</dd></div>
            <div className="row"><dt>Due date</dt><dd>{deadline(task)}</dd></div>
          </dl>
          <h3>Progress remarks</h3>
          <p>{task.remarks || "No updates yet"}</p>
          <div className="flex gap-2">{actions(task)}</div>
        </div>
      ),
    })
  }
  return (
    <>
      {admin && (
        <div className="page-head">
          <h1>{title || "Tasks"}</h1>
          <button type="button" className="primary" onClick={() => form()}>+ Assign task</button>
        </div>
      )}
      <div className="task-tools">
        <div className="task-views" role="group" aria-label="Task view">
          {[["Deadlines", FiCalendar], ["Kanban", FiColumns], ["List", FiList]].map(([name, Icon]) => (
            <button key={name} aria-pressed={view === name} onClick={() => setView(name)}>
              <Icon aria-hidden="true" />{name}
            </button>
          ))}
        </div>
        <label className="task-search">
          <FiSearch aria-hidden="true" />
          <input type="search" aria-label="Search tasks" placeholder="Search tasks…"
            value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <select aria-label="Task priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="">All priorities</option>
          {["Urgent", "High", "Medium", "Low"].map((level) => <option key={level}>{level}</option>)}
        </select>
      </div>
      <div className="task-filters" role="group" aria-label="Deadline filter">
        {[{ name: "All", items: matches }, ...groups].map(({ name, items }) => (
          <button key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}>
            {name} <span>{items.length}</span>
          </button>
        ))}
      </div>
      {!filtered.length ? (
        <section className="panel text-center space-y-3">
          <h2>{rows.length ? "No matching tasks" : "No tasks assigned yet"}</h2>
          {(query || priority || filter !== "All") &&
            <button className="btn-outline" onClick={clear}>Clear filters</button>}
        </section>
      ) : view === "Deadlines" ? (
        visible.filter((group) => group.items.length).map(({ name, items }) => (
          <section key={name} className="deadline-group">
            <h2 data-group={name}>{name} <span>{items.length}</span></h2>
            {items.map((task) => (
              <button className="deadline-row" key={task._id} onClick={() => details(task)}>
                <span className="task-date">
                  {new Date(task.deadline).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}
                  <strong>{task.deadline.slice(-2)}</strong>
                </span>
                <span className="task-title">
                  <strong>{task.title}</strong>
                  <span>{admin ? (task.employee?.name || "—") + " · " : ""}{formatDate(task.deadline)}</span>
                </span>
                <span className="task-tags">{badge(task.priority)}{badge(task.status)}</span>
                <FiChevronRight aria-hidden="true" />
              </button>
            ))}
          </section>
        ))
      ) : view === "Kanban" ? (
        <div className="task-board">
          {stages.map((status) => {
            const items = filtered.filter((r) => r.status === status)
            return (
              <section key={status}>
                <h2>{status} <span>{items.length}</span></h2>
                {!items.length && <p className="py-4 text-center">No tasks</p>}
                {items.map((r) => (
                  <article key={r._id}>
                    {badge(r.priority)}
                    <button className="task-link" onClick={() => details(r)}>{r.title}</button>
                    <p className="line-clamp-3">{r.description}</p>
                    {admin && <p>{r.employee?.name}</p>}
                    <p>{deadline(r)}</p>
                    {r.remarks && <p className="line-clamp-2">{r.remarks}</p>}
                    <div className="flex gap-2">{actions(r)}</div>
                  </article>
                ))}
              </section>
            )
          })}
        </div>
      ) : (
        <Table
          hideSearch
          rows={filtered}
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
