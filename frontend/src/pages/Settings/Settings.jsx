import Form from "../../components/Form/Form"
import { Link } from "react-router-dom"
import { auth } from "../../api/authApi"
export default function Settings() {
  return (
    <div className="pairs">
      <section className="panel">
        <Link to="/profile">View my profile →</Link>
        <h2 className="my-5">Change password</h2>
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
    </div>
  )
}
