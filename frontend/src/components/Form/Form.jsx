import { useState, useRef, useEffect } from "react"
import { FiEye, FiEyeOff, FiX } from "react-icons/fi"
export const label = (key) => key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())
export function Modal({ title, close, children }) {
  const ref = useRef()
  useEffect(() => {
    ref.current.showModal()
  }, [])
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="row mb-5">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <FiX />
        </button>
      </div>
      {children}
    </dialog>
  )
}
function Field({ field, value, skipPasswordPattern }) {
  const [show, set] = useState(false)
  const [key, type, caption, optional] = typeof field === "string" ? field.split(":") : field
  const password = type === "password"
  const props = { name: key, required: !optional, defaultValue: value?._id ?? value ?? "" }
  return (
    <label className={type === "textarea" ? "col-span-full" : ""}>
      {caption || label(key)}
      {!optional && <span aria-hidden="true" className="text-red-500 ml-0.5">*</span>}
      {Array.isArray(type) ? (
        <select {...props}>
          <option value="">Select…</option>
          {type.map((o) => (
            <option key={o._id || o} value={o._id || o}>
              {o.name || o}
            </option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea {...props} maxLength={key === "message" ? 4000 : key === "description" ? 2000 : 500} />
      ) : (
        <span className="relative block">
          <input
            {...props}
            type={password && show ? "text" : type || "text"}
            min={type === "number" ? 0 : undefined}
            max={type === "number" ? 1000000000 : undefined}
            maxLength={password ? 72 : 500}
            pattern={
              password && skipPasswordPattern
                ? undefined
                : {
                    password: "(?=.*[a-zA-Z])(?=.*[0-9]).{8,}",
                    confirmPassword: "(?=.*[a-zA-Z])(?=.*[0-9]).{8,}",
                    phone: "[6-9][0-9]{9}",
                    pin: "[1-9][0-9]{5}",
                    otp: "[0-9]{6}",
                  }[key]
            }
            title={
              password
                ? "At least 8 characters with letters and numbers"
                : key === "phone"
                  ? "10-digit Indian mobile number starting with 6–9"
                  : key === "pin"
                    ? "6-digit PIN code"
                    : undefined
            }
          />
          {password && (
            <button
              aria-label="Toggle password"
              className="absolute right-1 top-1"
              type="button"
              onClick={() => set(!show)}
            >
              {show ? <FiEyeOff /> : <FiEye />}
            </button>
          )}
        </span>
      )}
    </label>
  )
}
export default function Form({
  fields = [],
  initial = {},
  submit,
  action = "Save changes",
  skipPasswordPattern = false,
  validate,
  children,
}) {
  const [busy, set] = useState(false),
    [error, fail] = useState("")
  async function save(event) {
    event.preventDefault()
    set(true)
    fail("")
    try {
      const data = Object.fromEntries(new FormData(event.currentTarget))
      if (data.password && new TextEncoder().encode(data.password).length > 72 && !skipPasswordPattern)
        throw Error("Password must be at most 72 UTF-8 bytes")
      if (data.confirmPassword !== undefined && data.confirmPassword !== data.password)
        throw Error("Passwords do not match")
      delete data.confirmPassword
      if (validate) {
        const msg = validate(data)
        if (msg) throw Error(msg)
      }
      await submit(data)
    } catch (e) {
      fail(e.message)
    } finally {
      set(false)
    }
  }
  return (
    <form onSubmit={save} className={"grid gap-4 " + (fields.length > 5 ? "sm:grid-cols-2" : "")}>
      {fields.map((field) => (
        <Field
          key={String(field).split(/[:,]/)[0]}
          field={field}
          value={initial[(typeof field === "string" ? field.split(":") : field)[0]]}
          skipPasswordPattern={skipPasswordPattern}
        />
      ))}
      {children}
      {error && (
        <p role="alert" className="col-span-full">
          {error}
        </p>
      )}
      <button
        aria-busy={busy}
        aria-label={action}
        disabled={busy}
        className="primary hover-lift col-span-full"
      >
        {busy ? <span aria-hidden="true" className="skeleton w-24 my-1" /> : action}
      </button>
    </form>
  )
}
