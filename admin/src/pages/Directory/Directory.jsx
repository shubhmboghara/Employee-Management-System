import * as directory from "../../api/departmentApi"
import Table from "../../components/Table/Table"
export default function Directory(props) {
  const { section, edit, employees } = props,
    api = directory[section],
    key = section.slice(0, -1)
  const form = (row) =>
    edit({
      title: (row ? "Edit " : "New ") + key,
      fields: ["name"],
      initial: row,
      submit: (data) => (row ? api.update(row._id, data) : api.create(data)),
    })
  return (
    <>
      <div className="page-head">
        <h1>{props.title || key[0].toUpperCase() + key.slice(1) + "s"}</h1>
        <button type="button" className="primary" onClick={() => form()}>
          + Add {key}
        </button>
      </div>
      <Table
        rows={props[section].map((d) => ({
          ...d,
          employees: employees.filter((e) => e[key]?._id === d._id).length,
        }))}
        columns={{ name: null, employees: null }}
        actions={(row) => (
          <>
            <button type="button" className="btn-outline" onClick={() => form(row)}>
              Edit
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={() =>
                edit({
                  title: "Delete " + row.name + "?",
                  action: "Delete",
                  submit: () => api.remove(row._id),
                })
              }
            >
              Delete
            </button>
          </>
        )}
      />
    </>
  )
}
