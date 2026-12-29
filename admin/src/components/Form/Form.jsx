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
  const closingRef = useRef(false)
  const titleId = useId()
  useEffect(() => {
    closeRef.current = close
  }, [close])
  useEffect(() => {
    const dialog = ref.current
    const opener = document.activeElement
    closingRef.current = false
    if (!dialog.open) dialog.showModal()
    let removeListeners = () => {}
    if (!("closedBy" in HTMLDialogElement.prototype)) {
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
      removeListeners = () => {
        dialog.removeEventListener("pointerdown", onDown)
        dialog.removeEventListener("pointerup", onUp)
      }
    }
    return () => {
      closingRef.current = true
      removeListeners()
      if (dialog.open) dialog.close()
      if (opener && opener.isConnected && typeof opener.focus === "function") {
        opener.focus({ preventScroll: true })
      }
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={className || undefined}
      closedby="any"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        closeRef.current()
      }}
      onClose={() => {
        if (!closingRef.current) closeRef.current()
      }}
    >
      <div className="row mb-5">
        <h2 id={titleId}>{title}</h2>
        <button type="button" aria-label="Close dialog" onClick={close}>
          <FiX aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  )
}
const FIELD_HINTS = {
  phone: "10-digit Indian mobile number starting with 6–9",
  pin: "6-digit PIN code",
  otp: "6-digit verification code from your email",
}
function describeValidity(control, caption, key) {
  if (control.validity.valueMissing) {
    if (key === "confirmPassword") return "Re-enter your new password."
    if (control.tagName === "SELECT") return `Select ${caption.toLowerCase()}.`
    return `Enter ${caption.toLowerCase()}.`
  }
  if (control.validity.typeMismatch && control.type === "email")
    return "Enter a valid email address."
  if (control.validity.patternMismatch)
    return control.title || `Enter a valid ${caption.toLowerCase()}.`
  if (control.validity.tooShort)
    return `${caption} must be at least ${control.minLength} characters.`
  if (control.validity.tooLong)
    return `${caption} must be at most ${control.maxLength} characters.`
  if (control.validity.rangeUnderflow)
    return `${caption} must be at least ${control.min}.`
  if (control.validity.rangeOverflow)
    return `${caption} must be at most ${control.max}.`
  return control.validationMessage || `Enter a valid ${caption.toLowerCase()}.`
}
function Field({
  field,
  value,
  error,
  fullWidth,
  onFieldChange,
  skipPasswordPattern,
  minDate,
  numberMax,
  idPrefix,
}) {
  const [show, set] = useState(false)
  const [key, type, caption, optional] = typeof field === "string" ? field.split(":") : field
  const displayCaption = caption || label(key)
  const password = type === "password"
  const isMoney = type === "number" && INR_FIELDS.has(key)
  const inputId = idPrefix + "-" + key
  const hintText =
    key === "password" && !skipPasswordPattern && !/8\+/.test(displayCaption)
      ? "At least 8 characters with letters and numbers"
      : FIELD_HINTS[key]
  const hintId = hintText ? inputId + "-hint" : undefined
  const errorId = error ? inputId + "-error" : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined
  const props = {
    id: inputId,
    name: key,
    required: !optional,
    defaultValue: value?._id ?? value ?? "",
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
    onChange: onFieldChange ? (e) => onFieldChange(key, e.currentTarget) : undefined,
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
    <div className={"field-group " + (type === "textarea" || fullWidth ? "col-span-full" : "")}>
      <label htmlFor={inputId}>
        {displayCaption}
        {!optional && (
          <span aria-hidden="true" className="text-red-700 ml-0.5">
            *
          </span>
        )}
      </label>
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
        <span className={"field-control " + (isMoney ? "input-inr" : "")}>
          {isMoney && (
            <span aria-hidden="true" className="inr-prefix">
              ₹
            </span>
          )}
          <input
            {...props}
            type={password && show ? "text" : type || "text"}
            placeholder={PLACEHOLDERS[key]}
            autoComplete={key === "otp" ? "one-time-code" : autoComplete}
            inputMode={["otp", "pin"].includes(key) ? "numeric" : undefined}
            min={
              type === "number"
                ? 0
                : type === "date" && minDate && (key === "start" || key === "end")
                  ? minDate
                  : undefined
            }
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
              aria-label={show ? "Hide password" : "Show password"}
              aria-pressed={show}
              className="password-toggle absolute right-1"
              type="button"
              onClick={() => set(!show)}
            >
              {show ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
            </button>
          )}
        </span>
      )}
      {hintText && (
        <p id={hintId} className="field-hint">
          {hintText}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="field-error">
          {error}
        </p>
      )}
    </div>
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
    [error, fail] = useState(""),
    [fieldErrors, setFieldErrors] = useState({})
  const [snapshot, setSnapshot] = useState(initial)
  useEffect(() => {
    if (!busy) {
      setSlow(false)
      return
    }
    const timer = setTimeout(() => setSlow(true), 4000)
    return () => clearTimeout(timer)
  }, [busy])
  function clearFieldError(name, control) {
    setFieldErrors((prev) => {
      if (!prev[name]) return prev
      if (control && !control.validity.valid) return prev
      const next = { ...prev }
      delete next[name]
      return next
    })
  }
  async function save(event) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const nextErrors = {}
    let firstInvalid = null
    for (const field of fields) {
      const [key, , caption] = typeof field === "string" ? field.split(":") : field
      const control = form.elements.namedItem(key)
      if (!control || !control.validity) continue
      if (!control.validity.valid) {
        nextErrors[key] = describeValidity(control, caption || label(key), key)
        if (!firstInvalid) firstInvalid = control
      }
    }
    if (Object.keys(nextErrors).length) {
      fail("")
      setFieldErrors(nextErrors)
      firstInvalid?.focus()
      return
    }
    set(true)
    fail("")
    setFieldErrors({})
    try {
      const data = Object.fromEntries(new FormData(form))
      if (
        data.password &&
        new TextEncoder().encode(data.password).length > 72 &&
        !skipPasswordPattern
      ) {
        setFieldErrors({ password: "Password must be at most 72 UTF-8 bytes" })
        form.elements.namedItem("password")?.focus()
        return
      }
      if (data.confirmPassword !== undefined && data.confirmPassword !== data.password) {
        setFieldErrors({ confirmPassword: "Passwords do not match" })
        form.elements.namedItem("confirmPassword")?.focus()
        return
      }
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
  const fieldKey = (f) => (typeof f === "string" ? f.split(":") : f)[0]
  const hasDatePair =
    fields.length === 4 &&
    fields.some((f) => fieldKey(f) === "start") &&
    fields.some((f) => fieldKey(f) === "end")
  return (
    <form
      noValidate
      onSubmit={save}
      onChange={
        renderFooter
          ? (e) => setSnapshot(Object.fromEntries(new FormData(e.currentTarget)))
          : undefined
      }
      className={"grid gap-4 " + (fields.length > 5 || hasDatePair ? "sm:grid-cols-2" : "")}
    >
      {note && <div className="col-span-full note-box">{note}</div>}
      {fields.map((field) => {
        const key = fieldKey(field)
        return (
          <Field
            key={String(field).split(/[:,]/)[0]}
            field={field}
            value={initial[key]}
            error={fieldErrors[key]}
            fullWidth={hasDatePair && key === "type"}
            onFieldChange={clearFieldError}
            skipPasswordPattern={skipPasswordPattern}
            minDate={minDate}
            numberMax={numberMax}
            idPrefix={idPrefix}
          />
        )
      })}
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
