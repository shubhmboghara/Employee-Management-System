import { assets } from "../../api/workplaceApi"
import Table, { badge, formatDate, person } from "../../components/Table/Table"

export default function Assets({ assets: rows = [], employees = [], admin, edit }) {
  const assign = () =>
    edit({
      title: "Assign equipment",
      fields: [
        ["employee", employees.filter((e) => e.active)],
        "name:text:Equipment",
        "tag:text:Unique asset tag",
      ],
      submit: assets.create,
    })
  return (
    <Table
      rows={rows}
      emptyText="No assigned equipment"
      toolbar={
        admin && (
          <button type="button" className="primary min-h-[32px] py-1 text-[13px]" onClick={assign}>
            + Assign equipment
          </button>
        )
      }
      columns={{
        name: null,
        tag: (r) => <span className="tabular-nums">{r.tag}</span>,
        ...(admin ? { employee: (r) => person(r.employee) } : {}),
        createdAt: (r) => <span className="whitespace-nowrap">{formatDate(r.createdAt)}</span>,
        status: (r) =>
          r.returnedAt ? (
            <span className="whitespace-nowrap text-[var(--muted)]">{formatDate(r.returnedAt)}</span>
          ) : (
            badge("Active")
          ),
      }}
      actions={
        admin
          ? (r) =>
              !r.returnedAt && (
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() =>
                    edit({
                      title: "Confirm equipment return?",
                      note: r.name + " · " + r.tag,
                      action: "Mark returned",
                      submit: () => assets.update(r._id, {}),
                    })
                  }
                >
                  Mark returned
                </button>
              )
          : undefined
      }
    />
  )
}
