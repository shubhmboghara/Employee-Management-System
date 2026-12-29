import { useState, useRef, useEffect, useId } from "react"
import { FiEye, FiEyeOff, FiX } from "react-icons/fi"
const LABELS = {
  employeeId: "Employee ID",
  currentPassword: "Current password",
  active: "Status",
  basicSalary: "Basic salary",
  joiningDate: "Joining date",
  birthDate: "Birth date",
  employmentType: "Employment type",
  paidAt: "Paid at",
}
const INR_FIELDS = new Set(["basicSalary", "allowances", "bonus", "deductions"])
const PLACEHOLDERS = {
  email: "you@company.com",
  password: "Enter password",
  currentPassword: "Enter current password",
  confirmPassword: "Re-enter new password",
  otp: "6-digit code",
  phone: "9876543210",
  pin: "395001",
}
export const label = (key) =>
  LABELS[key] || key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())
export function Modal({ title, close, className = "", children }) {
  const ref = useRef()
  const closeRef = useRef(close)
  const titleId = useId()
  useEffect(() => {
    closeRef.current = close
  }, [close])
  useEffect(() => {
    const dialog = ref.current
    if (!dialog.open) dialog.showModal()
    if ("closedBy" in HTMLDialogElement.prototype) return
    const outside = (e) => {
      const r = dialog.getBoundingClientRect()
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
    }
    let pressedOutside = false
    const onDown = (e) => {
      pressedOutside = outside(e)
    }
    const onUp = (e) => {
      if (pressedOutside && outside(e)) closeRef.current()
    }
    dialog.addEventListener("pointerdown", onDown)
    dialog.addEventListener("pointerup", onUp)
    return () => {
      dialog.removeEventListener("pointerdown", onDown)
      dialog.removeEventListener("pointerup", onUp)
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={className || undefined}
      closedby="any"
      aria-labelledby={titleId}
      onCancel={close}
      onClose={close}
    >
      <div className="row mb-5">
        <h2 id={titleId}>{title}</h2>
        <button type="button" aria-label="Close" onClick={close}>
          <FiX />
        </button>
      </div>
      {children}
    </dialog>
  )
}
function Field({ field, value, skipPasswordPattern, minDate, numberMax, idPrefix }) {
  const [show, set] = useState(false)
  const [key, type, caption, optional] = typeof field === "string" ? field.split(":") : field
  const password = type === "password"
  const isMoney = type === "number" && INR_FIELDS.has(key)
  const inputId = idPrefix + "-" + key
  const props = {
    id: inputId,
    name: key,
    required: !optional,
    defaultValue: value?._id ?? value ?? "",
  }
  const autoComplete =
    key === "email"
      ? "email"
      : password
        ? skipPasswordPattern || key === "currentPassword"
          ? "current-password"
          : "new-password"
        : undefined
  return (
    <label htmlFor={inputId} className={type === "textarea" ? "col-span-full" : ""}>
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
        <textarea
          {...props}
          maxLength={key === "message" ? 4000 : key === "description" ? 2000 : 500}
        />
      ) : (
        <span className={"relative block " + (isMoney ? "input-inr" : "")}>
          {isMoney && <span aria-hidden="true" className="inr-prefix">₹</span>}
          <input
            {...props}
            type={password && show ? "text" : type || "text"}
            placeholder={PLACEHOLDERS[key]}
            autoComplete={key === "otp" ? "one-time-code" : autoComplete}
            inputMode={["otp", "pin"].includes(key) ? "numeric" : undefined}
            min={type === "number" ? 0 : type === "date" && minDate && key === "start" ? minDate : type === "date" && minDate && key === "end" ? minDate : undefined}
            max={type === "number" ? (numberMax ?? 1000000000) : undefined}
            maxLength={password ? 72 : ["pin", "otp"].includes(key) ? 6 : 500}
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
              aria-pressed={show}
              className="password-toggle absolute right-1 top-1"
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
  minDate,
  numberMax,
  validate,
  onCancel,
  note,
  renderFooter,
  children,
}) {
  const idPrefix = useId()
  const [busy, set] = useState(false),
    [slow, setSlow] = useState(false),
    [error, fail] = useState("")
  const [snapshot, setSnapshot] = useState(initial)
  useEffect(() => {
    if (!busy) {
      setSlow(false)
      return
    }
    const timer = setTimeout(() => setSlow(true), 4000)
    return () => clearTimeout(timer)
  }, [busy])
  async function save(event) {
    event.preventDefault()
    if (busy) return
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
    <form
      onSubmit={save}
      onChange={
        renderFooter
          ? (e) => setSnapshot(Object.fromEntries(new FormData(e.currentTarget)))
          : undefined
      }
      className={"grid gap-4 " + (fields.length > 5 ? "sm:grid-cols-2" : "")}
    >
      {note && <div className="col-span-full note-box">{note}</div>}
      {fields.map((field) => (
        <Field
          key={String(field).split(/[:,]/)[0]}
          field={field}
          value={initial[(typeof field === "string" ? field.split(":") : field)[0]]}
          skipPasswordPattern={skipPasswordPattern}
          minDate={minDate}
          numberMax={numberMax}
          idPrefix={idPrefix}
        />
      ))}
      {children}
      {renderFooter && <div className="col-span-full">{renderFooter(snapshot)}</div>}
      {slow && (
        <p role="status" className="col-span-full text-center">
          Waking up server, this may take up to a minute…
        </p>
      )}
      {error && (
        <p role="alert" className="col-span-full">
          {error}
        </p>
      )}
      <div className={"col-span-full flex gap-2 " + (onCancel ? "justify-end" : "")}>
        {onCancel && (
          <button type="button" disabled={busy} className="btn-outline" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button
          type="submit"
          aria-busy={busy}
          aria-label={action}
          disabled={busy}
          className={"primary relative hover-lift " + (onCancel ? "" : "w-full")}
        >
          {action}
          {busy && <span aria-hidden="true" className="action-progress" />}
        </button>
      </div>
    </form>
  )
}
