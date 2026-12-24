import * as notices from "../../api/noticeApi"
export default function Notices(props) {
  const { section, edit, admin, today } = props,
    holiday = section === "holidays",
    api = notices[section]
  const name = holiday ? "holiday" : "announcement"
  const open = (row) =>
    edit({
      title: (row ? "Edit " : "New ") + name,
      initial: row,
      fields: ["title", holiday ? "date:date" : "message:textarea"],
      action: "Publish",
      submit: (data) => (row ? api.update(row._id, data) : api.create(data)),
    })
  return (
    <>
      {admin && (
        <div className="tools">
          <button className="primary" onClick={() => open()}>
            + Add {name}
          </button>
        </div>
      )}
      {!props[section].length && <p>No {section} yet</p>}
      {props[section].map((row) => (
        <section className="panel" key={row._id}>
          <p>
            {holiday
              ? (row.date >= today ? "Upcoming · " : "Past · ") + row.date
              : new Date(row.createdAt).toLocaleDateString("en-IN")}
          </p>
          <h2>{row.title}</h2>
          <div className="whitespace-pre-wrap">{row.message}</div>
          {admin && (
            <div className="flex mt-3">
              <button onClick={() => open(row)}>Edit</button>
              <button
                onClick={() =>
                  edit({
                    title: "Delete " + name + "?",
                    action: "Delete",
                    submit: () => api.remove(row._id),
                  })
                }
              >
                Delete
              </button>
            </div>
          )}
        </section>
      ))}
    </>
  )
}
