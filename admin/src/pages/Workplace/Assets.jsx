import { assets } from "../../api/workplaceApi"
import Table, { formatDate, person } from "../../components/Table/Table"

export default function Assets({ assets: rows = [], employees = [], admin, edit }) {
  const assign = () => edit({
    title: "Assign equipment",
    fields: [["employee", employees.filter(e => e.active)], "name:text:Equipment", "tag:text:Unique asset tag"],
    submit: assets.create,
  })
  return (
    <>
      <div className="row flex-wrap">
        <h2>Equipment</h2>
        {admin && <button className="btn-outline" onClick={assign}>Assign equipment</button>}
      </div>
      <Table rows={rows} emptyText="No assigned equipment" columns={{
        name: null, tag: null,
        ...(admin ? { employee: r => person(r.employee) } : {}),
        createdAt: r => formatDate(r.createdAt),
        returnedAt: r => r.returnedAt ? formatDate(r.returnedAt) : "In use",
      }} actions={admin ? r => !r.returnedAt && (
        <button className="btn-outline" onClick={() => edit({
          title: "Confirm equipment return?", note: r.name + " · " + r.tag,
          action: "Mark returned", submit: () => assets.update(r._id, {}),
        })}>Mark returned</button>
      ) : undefined} />
    </>
  )
}
