import { FiBriefcase, FiUser, FiMapPin } from "react-icons/fi"
import { Avatar, badge, formatDate, inr } from "../Table/Table"
import "./ProfileSheet.css"

function Info({ title, icon: Icon, fields }) {
  return (
    <section className="panel profile-info">
      <h3><Icon aria-hidden="true" />{title}</h3>
      <dl>
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value || <span>Not provided</span>}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export default function ProfileSheet({ user, manager, settings, children }) {
  const start = user.shiftStart || settings?.startTime
  const end = user.shiftEnd || settings?.endTime
  return (
    <div className="profile-sheet">
      <section className="panel profile-identity">
        <Avatar key={user.image} user={user} />
        <div className="profile-name">
          <div className="flex items-center gap-3 flex-wrap">
            <h2>{user.name}</h2>
            {badge(user.active ? "Active" : "Inactive")}
          </div>
          <p>{[user.designation?.name, user.department?.name].filter(Boolean).join(" · ")}</p>
          <strong>{user.employeeId}</strong>
          {!user.image && <p>Photo required for onboarding and ID card</p>}
        </div>
        <div className="profile-controls">{children}</div>
      </section>
      <div className="profile-columns">
        <Info icon={FiUser} title="Personal information" fields={[
          ["Email", user.email],
          ["Phone", user.phone],
          ["Date of birth", user.birthDate && formatDate(user.birthDate)],
          ["Gender", user.gender],
          ["Account role", user.role],
        ]} />
        <Info icon={FiBriefcase} title="Employment" fields={[
          ["Reporting manager", manager?.name || "Unassigned"],
          ["Joining date", formatDate(user.joiningDate)],
          ["Employment type", user.employmentType],
          ["Shift · IST", start && end && start + " – " + end],
          ["Basic salary", user.basicSalary != null && inr(user.basicSalary)],
        ]} />
      </div>
      <Info icon={FiMapPin} title="Address" fields={[
        ["Street address", user.address], ["City", user.city],
        ["State", user.state], ["PIN code", user.pin],
      ]} />
    </div>
  )
}
