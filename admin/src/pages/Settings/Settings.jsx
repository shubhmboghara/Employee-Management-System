import Form from "../../components/Form/Form"
import { auth } from "../../api/authApi"
import { updateSettings } from "../../api/reportApi"
export default function Settings({ settings, run }) {
  return (
    <div className="pairs">
      <section className="panel">
        <h2 className="mb-5">Change password</h2>
        <Form
          fields={[
            "currentPassword:password",
            "password:password:New password (8+ characters with letters and numbers)",
          ]}
          action="Change & sign out"
          submit={async (data) => {
            await auth("change-password", data)
            location.replace("/login")
          }}
        />
      </section>
      <section className="panel">
        <h2>Office hours · IST</h2>
        <p className="mb-5">
          For weekly days off, use 0 for Sunday through 6 for Saturday. Separate days with commas.
        </p>
        <Form
          fields={["startTime:time", "endTime:time", "weeklyOff:text:Weekly days off"]}
          initial={settings}
          submit={(data) => run(() => updateSettings(data))}
        />
      </section>
    </div>
  )
}
