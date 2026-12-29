import { useState } from "react"
import { assignments } from "../../api/workplaceApi"
import Table, { person } from "../../components/Table/Table"
import Assets from "./Assets"

export default function Team(props) {
  const { employees, settings, edit, assets: assetRows = [] } = props
  const [tab, setTab] = useState("assignments")
  const active = employees.filter((e) => e.active)
  const leaders = new Map(active.map((e) => [e._id, e.name]))
  function assign(row) {
    edit({
      title: "Team & shift · " + row.name,
      note: "Clear the manager to unassign. Leave both times empty to use office hours.",
      initial: { manager: row.manager, shiftStart: row.shiftStart, shiftEnd: row.shiftEnd },
      fields: [
        ["manager", active.filter((e) => e._id !== row._id), "Reporting manager", true],
        "shiftStart:time:Shift start · IST:optional",
        "shiftEnd:time:Shift end · IST:optional",
      ],
      validate: ({ shiftStart, shiftEnd }) =>
        (shiftStart || shiftEnd) && (!shiftStart || !shiftEnd || shiftStart >= shiftEnd)
          ? "Enter both times with the end after the start"
          : "",
      submit: (data) => assignments.update(row._id, data),
    })
  }
  return (
    <>
      <div className="row flex-wrap">
        <div className="status-tabs" role="tablist" aria-label="Team sections">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "assignments"}
            onClick={() => setTab("assignments")}
          >
            Reporting & shifts <span>{active.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "equipment"}
            onClick={() => setTab("equipment")}
          >
            Equipment <span>{assetRows.length}</span>
          </button>
        </div>
        <p className="text-[12px]">
          {tab === "assignments"
            ? "Departments are managed in Employees."
            : "Track laptops, monitors and assigned assets."}
        </p>
      </div>
      {tab === "assignments" ? (
        <Table
          rows={active.map((e) => ({
            ...e,
            leader: leaders.get(e.manager) || (e.manager ? "Unavailable" : "Unassigned"),
            shift: (e.shiftStart || settings.startTime) + " – " + (e.shiftEnd || settings.endTime),
          }))}
          columns={{
            name: person,
            department: null,
            leader: null,
            shift: (r) => <span className="whitespace-nowrap tabular-nums">{r.shift}</span>,
          }}
          actions={(row) => (
            <button type="button" className="btn-outline" onClick={() => assign(row)}>
              Edit
            </button>
          )}
        />
      ) : (
        <Assets {...props} />
      )}
    </>
  )
}
