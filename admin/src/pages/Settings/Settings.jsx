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
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((name, i) => {
            const val = String(i)
            return (
              <label key={val} className="inline-flex items-center gap-2 cursor-pointer border border-neutral-400/20 rounded-lg px-3 py-1.5">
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
  return (
    <div className="pairs">
      <section className="panel">
        <h2 className="mb-5">Change password</h2>
        <Form
          fields={[
            "currentPassword:password",
            "password:password:New password (8+ characters with letters and numbers)",
            "confirmPassword:password:Confirm new password",
          ]}
          action="Change & sign out"
          submit={async (data) => {
            await auth("change-password", data)
            location.replace("/login")
          }}
        />
      </section>
      {can(user, "settings") && (
        <section className="panel">
          <h2>Office hours · IST</h2>
          <p className="mb-5">Choose working hours and weekly off days.</p>
          <OfficeHours
            key={[settings?.startTime, settings?.endTime, settings?.weeklyOff, settings?.leavePolicy].join("|")}
            settings={settings}
            run={run}
          />
        </section>
      )}
      {can(user, "settings") && (
        <section className="panel">
          <h2>Company details</h2>
          <p className="mb-5">Shown on employee ID cards and My Team.</p>
          <Form initial={settings} fields={["company:text:Company name", "contactEmail:email:Company email"]}
            action="Save company" submit={values => run(() => saveCompany(values))} />
        </section>
      )}
    </div>
  )
}
