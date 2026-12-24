import { useState } from "react"
import { employees as api, uploadPhoto } from "../../api/employeeApi"
import Table, { Details, badge, person } from "../../components/Table/Table"
export const personal = [
  "phone:tel",
  ["gender", ["Female", "Male", "Other"]],
  "birthDate:date",
  "address",
  "city",
  "state",
  "pin",
]
export function Photo({ id, run }) {
  return (
    <label className="photo">
      Upload photo
      <input
        type="file"
        className="sr-only"
        accept="image/jpeg,image/png"
        onChange={(e) => {
          const file = e.target.files[0]
          if (!file) return
          if (file.size > 2097152 || !["image/jpeg", "image/png"].includes(file.type))
            return alert("Choose a JPEG or PNG up to 2 MB")
          const data = new FormData()
          data.append("photo", file)
          run(() => uploadPhoto(id, data)).catch((e) => alert(e.message))
        }}
      />
    </label>
  )
}
export function employeeForm({ edit, departments, designations }, row) {
  edit({
    title: row ? "Edit employee" : "Add employee",
    fields: [
      "name",
      "email:email",
      ...personal,
      "joiningDate:date",
      ["department", departments],
      ["designation", designations],
      ["employmentType", ["Full Time", "Part Time", "Contract", "Intern"]],
      "basicSalary:number",
    ],
    initial: row,
    action: row ? "Save changes" : "Create & invite",
    submit: (data) => (row ? api.update(row._id, data) : api.create(data)),
  })
}
export default function Employees(props) {
  const { employees, departments, edit, run } = props
  const [dept, set] = useState(""),
    [status, filter] = useState("")
  return (
    <>
      <div className="tools">
        <select aria-label="Department" onChange={(e) => set(e.target.value)}>
          <option value="">All departments</option>
          {departments.map((d) => (
            <option key={d._id}>{d.name}</option>
          ))}
        </select>
        <select aria-label="Status" onChange={(e) => filter(e.target.value)}>
          <option value="">All statuses</option>
          <option>Active</option>
          <option>Inactive</option>
        </select>
        <button className="primary" onClick={() => employeeForm(props)}>
          + Add employee
        </button>
      </div>
      <Table
        rows={employees.filter(
          (e) =>
            (!dept || e.department.name === dept) &&
            (!status || e.active === (status === "Active")),
        )}
        columns={{
          name: person,
          department: null,
          designation: null,
          active: (e) => badge(e.active ? "Active" : "Inactive"),
        }}
        actions={(row) => (
          <>
            <button
              onClick={() =>
                edit({
                  title: row.name,
                  content: (
                    <>
                      <Photo id={row._id} run={run} />
                      <Details record={row} />
                    </>
                  ),
                })
              }
            >
              View
            </button>
            <button onClick={() => employeeForm(props, row)}>Edit</button>
            <button
              onClick={() =>
                edit({
                  title: (row.active ? "Deactivate " : "Reactivate ") + row.name + "?",
                  action: "Confirm",
                  submit: () => api.update(row._id, { active: !row.active }),
                })
              }
            >
              {row.active ? "Deactivate" : "Reactivate"}
            </button>
          </>
        )}
      />
    </>
  )
}
