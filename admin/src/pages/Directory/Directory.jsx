import { useState } from "react"
import { FiBriefcase, FiAward, FiUsers, FiEdit2, FiTrash2, FiArrowRight } from "react-icons/fi"
import * as directory from "../../api/departmentApi"
import Table, { person, badge } from "../../components/Table/Table"
import "./Directory.css"

export default function Directory(props) {
  return <Groups key={props.section} {...props} />
}

function Groups(props) {
  const { section, edit, employees, title } = props
  const [query, search] = useState("")
  const [sort, order] = useState("name")
  const [limit, show] = useState(12)
  const key = section.slice(0, -1)
  const api = directory[section]
  const Icon = key === "department" ? FiBriefcase : FiAward
  const byGroup = new Map(props[section].map(row => [row._id, { ...row, members: [] }]))
  for (const employee of employees) byGroup.get(employee[key]?._id)?.members.push(employee)
  const groups = [...byGroup.values()]
  const rows = groups.filter(row => row.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (sort === "size" && b.members.length - a.members.length) || a.name.localeCompare(b.name))
  const form = row => edit({
    title: (row ? "Edit " : "New ") + key,
    fields: ["name"],
    initial: row,
    submit: data => row ? api.update(row._id, data) : api.create(data),
  })
  const view = row => edit({
    title: row.name,
    content: <Table rows={row.members.map(e => ({ ...e, status: e.active ? "Active" : "Inactive" }))}
      columns={{
        name: person,
        [key === "department" ? "designation" : "department"]: null,
        status: e => badge(e.status),
      }} />,
  })
  return (
    <>
      <div className="page-head flex-wrap">
        <div>
          <h1>{title}</h1>
          <p>{groups.length} {groups.length === 1 ? key : section} · {groups.filter(r => !r.members.length).length} unassigned</p>
        </div>
        <button type="button" className="primary" onClick={() => form()}>+ Add {key}</button>
      </div>
      <div className="group-tools">
        <input type="search" placeholder={"Search " + section + "…"} aria-label={"Search " + section}
          value={query} onChange={e => {
            search(e.target.value)
            show(12)
          }} />
        <select aria-label="Sort by" value={sort} onChange={e => order(e.target.value)}>
          <option value="name">Name A–Z</option>
          <option value="size">Most employees</option>
        </select>
      </div>
      {!rows.length && <div className="panel text-center">
        <Icon aria-hidden="true" className="group-icon mx-auto mb-3" />
        <h2>{groups.length ? "No matching " + section : "No " + section + " yet"}</h2>
        <p>{groups.length ? "Try another name." : "Add a " + key + " to start assigning employees."}</p>
      </div>}
      <div className="group-board">
        {rows.slice(0, limit).map(row => {
          const count = row.members.length
          const active = row.members.filter(e => e.active).length
          return (
            <article key={row._id} className="panel group-box">
              <div className="flex gap-3 items-center">
                <Icon aria-hidden="true" className="group-icon" />
                <h2>{row.name}</h2>
              </div>
              <div className="row">
                <div className="flex items-center gap-2"><FiUsers aria-hidden="true" /> {count} {count === 1 ? "employee" : "employees"}</div>
                <div className="group-faces" aria-hidden="true">
                  {row.members.slice(0, 3).map(e => <span key={e._id}>{e.name[0]}</span>)}
                  {count > 3 && <span>+{count - 3}</span>}
                </div>
              </div>
              <div>
                <div className="group-meter"><div style={{ width: (count ? active / count * 100 : 0) + "%" }} /></div>
                <p>{count ? active + " active · " + (count - active) + " inactive" : "No employees assigned"}</p>
              </div>
              <div className="row group-actions">
                {count ? <button type="button" onClick={() => view(row)}>View team <FiArrowRight aria-hidden="true" /></button> : <p>Unassigned</p>}
                <div className="flex gap-1">
                  <button type="button" aria-label={"Edit " + row.name} title="Edit" onClick={() => form(row)}><FiEdit2 aria-hidden="true" /></button>
                  <button type="button" aria-label={"Delete " + row.name} disabled={count > 0}
                    title={count ? "Reassign employees before deleting" : "Delete"}
                    onClick={() => edit({ title: "Delete " + row.name + "?", action: "Delete", submit: () => api.remove(row._id) })}>
                    <FiTrash2 aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          )
        })}
      </div>
      {limit < rows.length && <button type="button" className="btn-outline" onClick={() => show(limit + 12)}>Show more</button>}
    </>
  )
}
