import * as notices from "../../api/noticeApi"
import { formatDate } from "../../components/Table/Table"
export default function Notices(props) {
  const { section, edit, admin, today, title } = props,
    holiday = section === "holidays",
    api = notices[section]
  const name = holiday ? "holiday" : "announcement"
  const open = (row) =>
    edit({
      title: (row ? "Edit " : "New ") + name,
      initial: row,
      fields: ["title", holiday ? "date:date" : "message:textarea"],
      action: row ? "Save changes" : "Publish",
      submit: (data) => (row ? api.update(row._id, data) : api.create(data)),
    })
  return (
    <>
      {admin && (
        <div className="page-head">
          <h1>{title || (holiday ? "Holidays" : "Announcements")}</h1>
          <button type="button" className="primary" onClick={() => open()}>
            + Add {name}
          </button>
        </div>
      )}
      {!props[section].length && <p>No {section} yet</p>}
      <div className="notice-list">
        {props[section].map((row) => (
          <section className="panel" key={row._id}>
            <p>
              {holiday
                ? (row.date >= today ? "Upcoming · " : "Past · ") + formatDate(row.date)
                : formatDate(row.createdAt)}
            </p>
            <h2>{row.title}</h2>
            {row.message && <div className="whitespace-pre-wrap">{row.message}</div>}
            {admin && (
              <div className="flex gap-2 mt-3">
                <button type="button" className="btn-outline" onClick={() => open(row)}>
                  Edit
                </button>
                <button
                  type="button"
                  className="btn-danger"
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
      </div>
    </>
  )
}
