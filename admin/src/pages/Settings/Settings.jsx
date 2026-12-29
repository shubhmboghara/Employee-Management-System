import { Avatar, badge } from "../../components/Table/Table"
import { FiLock, FiUser, FiClock, FiBriefcase } from "react-icons/fi"
import "./Settings.css"
import { saveCompany } from "../../api/workplaceApi"
import { useState } from "react"
import Form from "../../components/Form/Form"
import { auth } from "../../api/authApi"
import { updateSettings } from "../../api/reportApi"
import { can } from "../../utils/rbac"
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
function OfficeHours({ settings, run }) {
  const [days, setDays] = useState(
    () => (settings?.weeklyOff || "0").split(",").map((d) => d.trim()).filter(Boolean),
  )
  const toggleDay = (d) =>
    setDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort(),
    )
  return (
    <Form
      action="Save office hours"
      fields={["startTime:time", "endTime:time"]}
      initial={settings}
      validate={(data) => {
        if (data.startTime >= data.endTime) return "End time must follow start time"
        if (!days.length || days.length >= 7) return "Select 1 to 6 weekly off days"
        return ""
      }}
      submit={(data) => run(() => updateSettings({ ...data, weeklyOff: days.join(",") }))}
    >
      <label className="col-span-full">
        Count leave using
        <select name="leavePolicy" defaultValue={settings.leavePolicy || "Calendar days"}>
          <option>Calendar days</option>
          <option>Working days</option>
        </select>
        <p className="mt-2">Working days exclude holidays and weekly days off. Changes apply to new requests only.</p>
      </label>
      <div className="col-span-full">
        <p className="mb-2">Weekly days off</p>
        <div className="week-options">
          {WEEKDAYS.map((name, i) => {
            const val = String(i)
            return (
              <label key={val} className="cursor-pointer">
                <input
                  type="checkbox"
                  style={{ width: "auto", marginTop: 0 }}
                  checked={days.includes(val)}
                  onChange={() => toggleDay(val)}
                />
                <span>{name}</span>
              </label>
            )
          })}
        </div>
      </div>
    </Form>
  )
}
export default function Settings({ user, settings, run }) {
  const canEditSettings = can(user, "settings")
  const details = {
    Access: user.isSuperAdmin ? "Super Admin" : "Admin",
    Modules: user.isSuperAdmin ? "Full access" : user.permissions?.length || "None",
    ...(canEditSettings
      ? {}
      : {
          Company: settings.company,
          "Office hours": settings.startTime + " – " + settings.endTime + " IST",
          "Weekly days off": settings.weeklyOff.split(",").map((day) => WEEKDAYS[day]).join(", "),
          "Leave policy": settings.leavePolicy,
        }),
  }
  return (
    <div className="settings-page">
      <section className="panel settings-owner">
        <div>
          <Avatar key={user.image} user={user} />
          <div>
            <h2>{user.name}</h2>
            <p>{user.employeeId && user.employeeId + " · "}{user.email}</p>
          </div>
        </div>
        {badge(user.active ? "Active" : "Inactive")}
      </section>
      <div className="settings-grid">
        <section className="panel">
          <h2><FiUser aria-hidden="true" />Work account</h2>
          <dl>
            {Object.entries(details).map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value || "Unassigned"}</dd></div>
            ))}
          </dl>
        </section>
        <section className="panel">
          <h2><FiLock aria-hidden="true" />Change password</h2>
          <p>Changing your password signs you out of all sessions.</p>
          <Form
            fields={[
              "currentPassword:password",
              "password:password:New password (8+ characters with letters and numbers)",
              "confirmPassword:password:Confirm new password",
            ]}
            action="Change & sign out"
            submit={async data => {
              await auth("change-password", data)
              location.replace("/login")
            }}
          />
        </section>
      </div>
      {can(user, "settings") && (
        <div className="settings-grid">
          <section className="panel">
            <h2><FiBriefcase aria-hidden="true" />Company details</h2>
            <p>Shown on employee ID cards and My Team.</p>
            <Form initial={settings} fields={["company:text:Company name", "contactEmail:email:Company email"]}
              renderFooter={({ company, contactEmail }) => (
                <div className="company-preview">
                  <small>ID card preview</small>
                  <strong>{company?.trim() || "Company name"}</strong>
                  <p>{contactEmail?.trim() || "Company email"}</p>
                </div>
              )}
              action="Save company" submit={values => run(() => saveCompany(values))} />
          </section>
          <section className="panel settings-office">
            <h2><FiClock aria-hidden="true" />Office hours · IST</h2>
            <p>Choose working hours and weekly days off.</p>
            <OfficeHours
              key={[settings.startTime, settings.endTime, settings.weeklyOff, settings.leavePolicy].join("|")}
              settings={settings}
              run={run}
            />
          </section>
        </div>
      )}
    </div>
  )
}
