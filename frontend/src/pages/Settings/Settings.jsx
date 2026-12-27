import { Avatar, badge } from "../../components/Table/Table"
import { FiLock, FiUser } from "react-icons/fi"
import "./Settings.css"
import Form from "../../components/Form/Form"
import { Link } from "react-router-dom"
import { auth } from "../../api/authApi"
export default function Settings({ user, settings, manager }) {
  const details = {
    Company: settings.company,
    Department: user.department?.name,
    Designation: user.designation?.name,
    Manager: manager?.name,
    "Shift hours": (user.shiftStart || settings.startTime) + " – " + (user.shiftEnd || settings.endTime) + " IST",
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
          <div className="settings-links">
            <Link to="/profile">View my profile</Link>
            <Link to="/team">My team</Link>
          </div>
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
    </div>
  )
}
