import ProfileSheet from "../../components/ProfileSheet/ProfileSheet"
import { FiCamera, FiEdit2 } from "react-icons/fi"
import Workflow from "../../components/Workflow/Workflow"
import { useState } from "react"
import { employees as api, promoteEmployee, resendInvite, uploadPhoto } from "../../api/employeeApi"
import Table, { badge, person } from "../../components/Table/Table"
import { PermissionPicker } from "../Admins/Admins"
import { DEFAULT_ADMIN_PERMISSIONS } from "../../utils/rbac"
export const personal = [
  "phone:tel:Phone:optional",
  ["gender", ["Female", "Male", "Other"], "Gender", "optional"],
  "birthDate:date:Birth Date:optional",
  "address:text:Address:optional",
  "city:text:City:optional",
  "state:text:State:optional",
  "pin:text:Pin:optional",
]
export function Photo({ id, run, notify }) {
  return (
    <label className="photo">
      <FiCamera aria-hidden="true" /> Upload photo
      <input
        type="file"
        className="sr-only"
        accept="image/jpeg,image/png"
        onChange={(e) => {
          const file = e.target.files[0]
          e.target.value = ""
          if (!file) return
          if (file.size > 2097152 || !["image/jpeg", "image/png"].includes(file.type))
            return notify("Choose a JPEG or PNG up to 2 MB")
          const data = new FormData()
          data.append("photo", file)
          run(() => uploadPhoto(id, data), "Photo updated").catch(() => {})
        }}
      />
    </label>
  )
}
export function employeeForm({ edit, departments, designations }, row) {
  edit({
    title: row ? "Edit employee" : "Add employee",
    note: row
      ? "Changing an employee's email resets their password, revokes their session, and sends a new activation code."
      : undefined,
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
  const { user, employees, departments, edit, run, notify, title } = props
  const [dept, set] = useState(""),
    [status, filter] = useState("")
  return (
    <>
      <div className="page-head">
        <h1>{title || "Employees"}</h1>
        <button type="button" className="primary" onClick={() => employeeForm(props)}>
          + Add employee
        </button>
      </div>
      <Workflow {...props} />
      <div className="tools">
        <select aria-label="Department" value={dept} onChange={(e) => set(e.target.value)}>
          <option value="">All departments</option>
          {departments.map((d) => (
            <option key={d._id} value={d._id}>
              {d.name}
            </option>
          ))}
        </select>
        <select aria-label="Status" value={status} onChange={(e) => filter(e.target.value)}>
          <option value="">All statuses</option>
          <option>Active</option>
          <option>Inactive</option>
        </select>
      </div>
      <Table
        stickyActions
        searchKeys={["employeeId", "name", "email", "phone", "department", "designation", "status"]}
        rows={employees
          .filter(
            (e) =>
              (!dept || e.department?._id === dept) &&
              (!status || e.active === (status === "Active")),
          )
          .map((e) => ({ ...e, status: e.active ? "Active" : "Inactive" }))}
        emptyText="No employees yet"
        columns={{
          name: person,
          department: null,
          designation: null,
          status: (e) => badge(e.status),
        }}
        actions={(row) => (
          <>
            <button
              type="button"
              className="btn-outline"
              onClick={() =>
                edit({
                  title: "Employee profile",
                  className: "modal-wide",
                  content: (
                    <ProfileSheet user={row} settings={props.settings}
                      manager={employees.find(e => e._id === row.manager && e.active)}>
                      <Photo id={row._id} run={run} notify={notify} />
                      <button className="primary" onClick={() => employeeForm(props, row)}>
                        <FiEdit2 aria-hidden="true" /> Edit employee
                      </button>
                    </ProfileSheet>
                  ),
                })
              }
            >
              View
            </button>
            <button type="button" className="btn-outline" onClick={() => employeeForm(props, row)}>
              Edit
            </button>
            {row.active && !row.verified && (
              <button
                type="button"
                className="btn-outline"
                onClick={() =>
                  run(() => resendInvite(row._id), "Activation code sent").catch(() => {})
                }
              >
                Resend code
              </button>
            )}
            {user?.isSuperAdmin && row.active && row.verified && (
              <button
                type="button"
                className="btn-outline"
                onClick={() =>
                  edit({
                    title: "Make " + row.name + " an Admin",
                    content: (
                      <PermissionPicker
                        initial={DEFAULT_ADMIN_PERMISSIONS}
                        action="Make Admin"
                        onSave={(perms) =>
                          run(
                            () => promoteEmployee(row._id, perms),
                            row.name + " is now an Admin",
                          )
                        }
                      />
                    ),
                  })
                }
              >
                Make Admin
              </button>
            )}
            <button
              type="button"
              className={row.active ? "btn-danger" : "btn-success"}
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
