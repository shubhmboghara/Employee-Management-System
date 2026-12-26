import { useState } from "react"
import { motion } from "framer-motion"
import Form from "../Form/Form"
import { auth } from "../../api/authApi"
import { Brand } from "../Sidebar/Sidebar"
export default function Login({ onSignedIn }) {
  const [pending, setPending] = useState(false)
  const [mode, set] = useState(location.pathname === "/activate" ? "reset-password" : "login"),
    [email, save] = useState(""),
    [note, message] = useState("")
  const login = mode === "login",
    reset = mode === "reset-password"
  const title = login ? "Employee Sign In" : reset ? "Verify your email" : "Request a code"
  async function submit(data) {
    setPending(true)
    const result = await auth(mode, data).finally(() => setPending(false))
    if (login) return onSignedIn(result.user)
    save(data.email)
    set(reset ? "login" : "reset-password")
    message(
      reset
        ? "Password saved. Sign in below."
        : "If the account is active, a six-digit code will arrive shortly.",
    )
  }
  const switchMode = (next) => {
    message("")
    set(next)
  }
  return (
    <main className="signin">
      <motion.section
        initial={{ opacity: 0, y: 15, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="credentials"
      >
        <Brand />

        <h1 className="mt-3">{title}</h1>
        <p className="mb-6">
          {note ||
            (login
              ? "Sign in with your work email to continue."
              : "Use your work email for activation or recovery.")}
        </p>
        <Form
          key={mode}
          skipPasswordPattern={login}
          initial={{ email }}
          fields={[
            "email:email:Work email",
            ...(reset ? ["otp:text:Email code"] : []),
            ...(login || reset
              ? [
                  "password:password:" +
                    (reset ? "New password (8+ characters with letters and numbers)" : "Password"),
                ]
              : []),
          ]}
          action={login ? "Sign in" : reset ? "Set password" : "Send code"}
          submit={submit}
        />
        <div className="flex flex-wrap mt-4 justify-center">
          {!login && (
            <button type="button" disabled={pending} onClick={() => switchMode("login")}>
              Sign in
            </button>
          )}
          {(login || reset) && (
            <button type="button" disabled={pending} onClick={() => switchMode("forgot-password")}>
              {login ? "Forgot password?" : "Resend code"}
            </button>
          )}
          {login && (
            <button type="button" disabled={pending} onClick={() => switchMode("reset-password")}>
              Activate account
            </button>
          )}
        </div>
      </motion.section>
    </main>
  )
}
