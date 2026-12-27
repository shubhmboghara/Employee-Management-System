import { person } from "../../components/Table/Table"
import Form from "../../components/Form/Form"
import { Link } from "react-router-dom"
import { auth } from "../../api/authApi"
export default function Settings({ user, settings, manager }) {
  return (
    <div className="pairs">
      <section className="panel">
        <h2 className="mb-2">Change password</h2>
        <p className="mb-5">Changing your password signs you out of all sessions.</p>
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
      <section className="panel space-y-5 self-start wrap-anywhere">
        <h2>Work account</h2>
        {person(user)}
        <dl className="space-y-3">
          {Object.entries({ Company: settings.company, Email: user.email, Department: user.department?.name,
            Designation: user.designation?.name, Manager: manager?.name }).map(([label, value]) => (
            <div className="row flex-wrap" key={label}><dt>{label}</dt><dd>{value || "Unassigned"}</dd></div>
          ))}
        </dl>
        <div className="flex gap-4 flex-wrap"><Link to="/profile">View my profile →</Link><Link to="/team">My team →</Link></div>
      </section>
    </div>
  )
}
