import { useState, useEffect } from "react"
import { FiCheckCircle, FiCircle, FiClock, FiFileText, FiTrendingUp } from "react-icons/fi"
import { employees as api, promoteEmployee, resendInvite, uploadPhoto } from "../../api/employeeApi"
import {
  getEmployeeHistory,
  getDocuments,
  getOnboarding,
  createSalaryRevision,
  downloadDocument,
} from "../../api/hrmsApi"
import Table, { badge, person, formatDate, inr } from "../../components/Table/Table"
import { PermissionPicker } from "../Admins/Admins"
import { DEFAULT_ADMIN_PERMISSIONS } from "../../utils/rbac"
import { serviceDuration, formatBytes } from "../../utils/hrms"
export const personal = [
  "phone:tel:Phone:optional",
  ["gender", ["Female", "Male", "Other"], "Gender", "optional"],
  "birthDate:date:Birth Date:optional",
  "address:text:Address:optional",
  "city:text:City:optional",
  "state:text:State:optional",
  "pin:text:Pin:optional",
  "emergencyContactName:text:Emergency Contact Name:optional",
  "emergencyContactRelation:text:Emergency Relation:optional",
  "emergencyContactPhone:tel:Emergency Phone:optional",
]
export function Photo({ id, run, notify }) {
  return (
    <label className="photo">
      Upload photo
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
const flattenEmployee = (row) =>
  row
    ? {
        ...row,
        emergencyContactName: row.emergencyContact?.name || "",
        emergencyContactRelation: row.emergencyContact?.relation || "",
        emergencyContactPhone: row.emergencyContact?.phone || "",
      }
    : undefined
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
      ...(row ? ["changeReason:text:Reason for role / salary change:optional"] : []),
    ],
    initial: flattenEmployee(row),
    validate: (data) => {
      if (data.emergencyContactPhone && !/^[6-9]\d{9}$/.test(data.emergencyContactPhone))
        return "Enter a valid 10-digit Indian phone number for emergency contact"
      return ""
    },
    action: row ? "Save changes" : "Create & invite",
    submit: (data) => (row ? api.update(row._id, data) : api.create(data)),
  })
}
function EmployeeProfileModal({ row, today, run, notify, onRevise }) {
  const [tab, setTab] = useState("overview")
  const [history, setHistory] = useState([])
  const [docs, setDocs] = useState([])
  const [onb, setOnb] = useState(null)
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([
      getEmployeeHistory(row._id).catch(() => []),
      getDocuments(row._id).catch(() => []),
      getOnboarding(row._id).catch(() => null),
    ]).then(([h, d, o]) => {
      if (active) {
        setHistory(h)
        setDocs(d)
        setOnb(o)
        setLoading(false)
      }
    })
    return () => {
      active = false
    }
  }, [row._id])
  const ec = row.emergencyContact
  return (
    <div className="grid gap-4">
      <div className="profile-hero">
        <div className="flex items-center gap-3">
          {row.image ? (
            <img src={row.image} alt={row.name} className="w-14 h-14 rounded-full object-cover" />
          ) : (
            <b className="avatar w-14 h-14 text-lg">{row.name[0]}</b>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <strong className="text-base">{row.name}</strong>
              {badge(row.active ? "Active" : "Inactive")}
              {!row.verified && badge("Pending")}
            </div>
            <p>{row.employeeId} · {row.designation?.name || "—"} · {row.department?.name || "—"}</p>
            <p className="inline-flex items-center gap-1 mt-0.5 text-xs">
              <FiClock size={12} /> Service: {serviceDuration(row.joiningDate, today)} (joined {formatDate(row.joiningDate)})
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Photo id={row._id} run={run} notify={notify} />
          <button type="button" className="btn-outline" onClick={onRevise}>
            <FiTrendingUp /> Revise salary
          </button>
        </div>
      </div>
      <div className="tab-strip" role="tablist">
        {[
          ["overview", "Overview"],
          ["history", "Career history (" + history.length + ")"],
          ["documents", "Documents (" + docs.length + ")"],
          ["onboarding", "Onboarding"],
        ].map(([id, text]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? "active" : ""}
            onClick={() => setTab(id)}
          >
            {text}
          </button>
        ))}
      </div>
      {tab === "overview" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="profile-box">
            <h3>Work details</h3>
            <dl>
              <div className="row py-1.5"><dt>Email</dt><dd>{row.email}</dd></div>
              <div className="row py-1.5"><dt>Phone</dt><dd>{row.phone || "—"}</dd></div>
              <div className="row py-1.5"><dt>Department</dt><dd>{row.department?.name || "—"}</dd></div>
              <div className="row py-1.5"><dt>Designation</dt><dd>{row.designation?.name || "—"}</dd></div>
              <div className="row py-1.5"><dt>Employment type</dt><dd>{row.employmentType}</dd></div>
              <div className="row py-1.5"><dt>Basic salary</dt><dd><strong>{inr(row.basicSalary)}</strong></dd></div>
            </dl>
          </div>
          <div className="profile-box">
            <h3>Personal & emergency contact</h3>
            <dl>
              <div className="row py-1.5"><dt>Gender</dt><dd>{row.gender || "—"}</dd></div>
              <div className="row py-1.5"><dt>Birth date</dt><dd>{row.birthDate ? formatDate(row.birthDate) : "—"}</dd></div>
              <div className="row py-1.5"><dt>Address</dt><dd>{[row.address, row.city, row.state, row.pin].filter(Boolean).join(", ") || "—"}</dd></div>
              <div className="row py-1.5 border-t border-neutral-400/20 mt-2 pt-2"><dt>Emergency contact</dt><dd>{ec?.name || "—"}</dd></div>
              <div className="row py-1.5"><dt>Relation</dt><dd>{ec?.relation || "—"}</dd></div>
              <div className="row py-1.5"><dt>Emergency phone</dt><dd>{ec?.phone || "—"}</dd></div>
            </dl>
          </div>
        </div>
      )}
      {tab === "history" && (
        loading ? <span className="skeleton h-20" /> : !history.length ? (
          <p className="py-4">No recorded employment history yet.</p>
        ) : (
          <div className="timeline">
            {history.map((h) => (
              <div className="timeline-item" key={h._id}>
                <span className="timeline-dot" />
                <div className="grow">
                  <div className="row flex-wrap gap-2">
                    <strong>{h.type}</strong>
                    <span className="text-xs text-slate-500">{formatDate(h.effectiveDate)}</span>
                  </div>
                  {(h.fromValue || h.toValue) && (
                    <p className="mt-0.5">
                      {h.fromValue ? h.fromValue + " → " : ""}
                      <strong>{h.toValue}</strong>
                    </p>
                  )}
                  {h.reason && <p className="text-xs mt-0.5">{h.reason}</p>}
                  <p className="text-xs opacity-75">By {h.actorName || "System"}</p>
                </div>
              </div>
            ))}
          </div>
        )
      )}
      {tab === "documents" && (
        loading ? <span className="skeleton h-20" /> : !docs.length ? (
          <p className="py-4">No documents uploaded for this employee.</p>
        ) : (
          <div className="detail-list">
            {docs.map((d) => (
              <div className="detail-row" key={d._id}>
                <div className="flex items-center gap-2">
                  <FiFileText />
                  <div>
                    <strong>{d.title}</strong>
                    <p>{d.category} · {formatBytes(d.size)}{d.expiryDate ? " · Exp " + formatDate(d.expiryDate) : ""}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {badge(d.status)}
                  <button type="button" className="btn-outline" onClick={() => downloadDocument(d, notify)}>Download</button>
                </div>
              </div>
            ))}
          </div>
        )
      )}
      {tab === "onboarding" && (
        loading ? <span className="skeleton h-20" /> : !onb ? (
          <p className="py-4">Onboarding status unavailable.</p>
        ) : (
          <div className="grid gap-3">
            <div className="detail-summary">
              <div className="detail-stat"><span>Status</span><strong>{onb.status}</strong></div>
              <div className="detail-stat"><span>Overall</span><strong>{onb.progress}%</strong></div>
              <div className="detail-stat"><span>Profile</span><strong>{onb.profile.percent}%</strong></div>
            </div>
            <div className="track">
              <div style={{ width: onb.progress + "%", background: onb.progress === 100 ? "#10b981" : "var(--brand)" }} />
            </div>
            {[...onb.autoSteps, ...onb.checklist].map((s, idx) => (
              <div className="onb-step" key={s._id || s.key || idx}>
                <span className={s.completed ? "text-emerald-600" : "text-slate-400"}>
                  {s.completed ? <FiCheckCircle /> : <FiCircle />}
                </span>
                <div className="grow">
                  <strong>{s.title}</strong>
                  {s.description && <p>{s.description}</p>}
                </div>
                {badge(s.completed ? "Completed" : "Pending")}
              </div>
            ))}
          </div>
        )
      )}
    </div>
  )
}
export default function Employees(props) {
  const { user, employees, departments, today, edit, run, notify, title } = props
  const [dept, set] = useState(""),
    [status, filter] = useState("")
  const openRevision = (row) =>
    edit({
      title: "Salary revision · " + row.name,
      note: "Current basic salary: " + inr(row.basicSalary),
      fields: ["newSalary:number:New basic salary", "effectiveDate:date:Effective date", "reason:textarea:Reason"],
      initial: { newSalary: row.basicSalary, effectiveDate: today },
      action: "Save revision",
      message: "Salary revised and logged",
      submit: (data) =>
        createSalaryRevision(row._id, {
          newSalary: Number(data.newSalary),
          effectiveDate: data.effectiveDate,
          reason: data.reason,
        }),
    })
  return (
    <>
      <div className="page-head">
        <h1>{title || "Employees"}</h1>
        <button type="button" className="primary" onClick={() => employeeForm(props)}>
          + Add employee
        </button>
      </div>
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
          tenure: (e) => (
            <span className="whitespace-nowrap">{serviceDuration(e.joiningDate, today)}</span>
          ),
          status: (e) => badge(e.status),
        }}
        actions={(row) => (
          <>
            <button
              type="button"
              className="btn-outline"
              onClick={() =>
                edit({
                  title: row.name + " · Profile",
                  className: "modal-wide",
                  content: (
                    <EmployeeProfileModal
                      row={row}
                      today={today}
                      run={run}
                      notify={notify}
                      onRevise={() => openRevision(row)}
                    />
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
