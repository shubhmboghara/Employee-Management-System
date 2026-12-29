import { assignments } from "../../api/workplaceApi"
import Table, { person } from "../../components/Table/Table"
import Assets from "./Assets"

export default function Team(props) {
  const { employees, settings, edit } = props
  const active = employees.filter(e => e.active)
  const leaders = new Map(active.map(e => [e._id, e.name]))
  function assign(row) {
    edit({
      title: "Team & shift · " + row.name,
      note: "Clear the manager to unassign. Leave both times empty to use office hours.",
      initial: { manager: row.manager, shiftStart: row.shiftStart, shiftEnd: row.shiftEnd },
      fields: [
        ["manager", active.filter(e => e._id !== row._id), "Reporting manager", true],
        "shiftStart:time:Shift start · IST:optional",
        "shiftEnd:time:Shift end · IST:optional",
      ],
      validate: ({ shiftStart, shiftEnd }) => (shiftStart || shiftEnd) &&
        (!shiftStart || !shiftEnd || shiftStart >= shiftEnd) ? "Enter both times with the end after the start" : "",
      submit: data => assignments.update(row._id, data),
    })
  }
  return (
    <>
      <p>Active employees · Department assignments are managed in Employees.</p>
      <Table rows={active.map(e => ({
        ...e, leader: leaders.get(e.manager) || (e.manager ? "Unavailable" : "Unassigned"),
        shift: (e.shiftStart || settings.startTime) + " – " + (e.shiftEnd || settings.endTime),
      }))} columns={{
        name: person, department: null, leader: null, shift: null,
      }} actions={row => <button className="btn-outline" onClick={() => assign(row)}>Edit assignment</button>} />
      <Assets {...props} />
    </>
  )
}
