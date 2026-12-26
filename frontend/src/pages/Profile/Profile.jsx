import { useState, useEffect } from "react"
import { Link } from "react-router-dom"
import { FiCheckCircle, FiCircle, FiClock, FiUpload } from "react-icons/fi"
import { badge, formatDate, inr } from "../../components/Table/Table"
import { updateProfile, uploadPhoto } from "../../api/employeeApi"
import { getMyHistory, getOnboarding, toggleOnboardingItem } from "../../api/hrmsApi"
import { serviceDuration } from "../../utils/hrms"
const personal = [
  "phone:tel:Phone:optional",
  ["gender", ["Female", "Male", "Other"], "Gender", "optional"],
  "birthDate:date:Birth Date:optional",
  "address:text:Address:optional",
  "city:text:City:optional",
  "state:text:State:optional",
  "pin:text:Pin:optional",
  "emergencyContactName:text:Emergency Contact Name:optional",
  "emergencyContactRelation:text:Emergency Relation:optional",
  "emergencyContactPhone:tel:Emergency Phone:optional",
]
function Photo({ run, notify }) {
  return (
    <label className="photo">
      Upload photo
      <input
        type="file"
        className="sr-only"
        accept="image/jpeg,image/png"
        onChange={(e) => {
          const file = e.target.files[0]
          e.target.value = ""
          if (!file) return
          if (file.size > 2097152 || !["image/jpeg", "image/png"].includes(file.type))
            return notify("Choose a JPEG or PNG up to 2 MB")
          const data = new FormData()
          data.append("photo", file)
          run(() => uploadPhoto(undefined, data), "Photo updated").catch(() => {})
        }}
      />
    </label>
  )
}
export default function Profile({ user, today, onboarding: initialOnb, edit, run, notify }) {
  const [tab, setTab] = useState("overview")
  const [history, setHistory] = useState([])
  const [onb, setOnb] = useState(initialOnb || null)
  const [loadingHist, setLoadingHist] = useState(false)
  const [busyItem, setBusyItem] = useState("")
  useEffect(() => {
    setOnb(initialOnb || null)
  }, [initialOnb])
  useEffect(() => {
    if (tab !== "history") return
    let active = true
    setLoadingHist(true)
    getMyHistory()
      .then((res) => {
        if (active) setHistory(res)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingHist(false)
      })
    return () => {
      active = false
    }
  }, [tab])
  async function handleToggle(item) {
    setBusyItem(item._id)
    try {
      await toggleOnboardingItem(item._id, !item.completed)
      const fresh = await getOnboarding()
      setOnb(fresh)
      notify(item.completed ? "Step reopened" : "Step marked complete")
    } catch (e) {
      notify(e.message)
    } finally {
      setBusyItem("")
    }
  }
  const ec = user.emergencyContact
  return (
    <div className="grid gap-5">
      <section className="panel">
        <div className="profile-hero">
          <div className="flex items-center gap-4">
            {user.image ? (
              <img src={user.image} alt={user.name} className="w-16 h-16 rounded-full object-cover" />
            ) : (
              <b className="avatar w-16 h-16 text-xl">{user.name[0]}</b>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl">{user.name}</h2>
                {badge(user.active ? "Active" : "Inactive")}
              </div>
              <p>{user.employeeId} · {user.designation?.name} · {user.department?.name}</p>
              <p className="inline-flex items-center gap-1 mt-1 text-xs">
                <FiClock size={12} /> Service duration: {serviceDuration(user.joiningDate, today)} (joined {formatDate(user.joiningDate)})
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Photo run={run} notify={notify} />
            <button
              type="button"
              className="primary"
              onClick={() =>
                edit({
                  title: "Edit personal & emergency contact",
                  fields: personal,
                  initial: {
                    ...user,
                    emergencyContactName: ec?.name || "",
                    emergencyContactRelation: ec?.relation || "",
                    emergencyContactPhone: ec?.phone || "",
                  },
                  validate: (data) => {
                    if (data.emergencyContactPhone && !/^[6-9]\d{9}$/.test(data.emergencyContactPhone))
                      return "Enter a valid 10-digit Indian phone number"
                    return ""
                  },
                  submit: updateProfile,
                })
              }
            >
              Edit profile
            </button>
          </div>
        </div>
        {onb && (
          <div className="mt-4 pt-4 border-t border-neutral-400/20">
            <div className="row text-xs mb-1.5">
              <span><strong>Onboarding progress</strong> · {onb.status}</span>
              <strong>{onb.progress}% ({onb.requiredDone}/{onb.requiredTotal})</strong>
            </div>
            <div className="track">
              <div style={{ width: onb.progress + "%", background: onb.progress === 100 ? "#10b981" : "var(--brand)" }} />
            </div>
          </div>
        )}
      </section>
      <div className="tab-strip" role="tablist">
        {[
          ["overview", "Overview & Emergency"],
          ["onboarding", "Onboarding checklist"],
          ["history", "Career & Salary history"],
        ].map(([id, text]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? "active" : ""}
            onClick={() => setTab(id)}
          >
            {text}
          </button>
        ))}
      </div>
      {tab === "overview" && (
        <div className="pairs">
          <section className="panel">
            <h2 className="mb-3">Employment details</h2>
            <dl>
              <div className="row border-b border-neutral-400/20 py-2"><dt>Employee ID</dt><dd>{user.employeeId}</dd></div>
              <div className="row border-b border-neutral-400/20 py-2"><dt>Email</dt><dd>{user.email}</dd></div>
              <div className="row border-b border-neutral-400/20 py-2"><dt>Department</dt><dd>{user.department?.name || "—"}</dd></div>
              <div className="row border-b border-neutral-400/20 py-2"><dt>Designation</dt><dd>{user.designation?.name || "—"}</dd></div>
              <div className="row border-b border-neutral-400/20 py-2"><dt>Employment type</dt><dd>{user.employmentType}</dd></div>
              <div className="row border-b border-neutral-400/20 py-2"><dt>Joining date</dt><dd>{formatDate(user.joiningDate)}</dd></div>
              <div className="row py-2"><dt>Basic salary</dt><dd><strong>{inr(user.basicSalary)}</strong></dd></div>
            </dl>
          </section>
          <section className="panel">
            <h2 className="mb-3">Personal & emergency contact</h2>
            <dl>
              <div className="row border-b border-neutral-400/20 py-2"><dt>Phone</dt><dd>{user.phone || "—"}</dd></div>
              <div className="row border-b border-neutral-400/20 py-2"><dt>Gender</dt><dd>{user.gender || "—"}</dd></div>
              <div className="row border-b border-neutral-400/20 py-2"><dt>Birth date</dt><dd>{user.birthDate ? formatDate(user.birthDate) : "—"}</dd></div>
              <div className="row border-b border-neutral-400/20 py-2"><dt>Address</dt><dd>{[user.address, user.city, user.state, user.pin].filter(Boolean).join(", ") || "—"}</dd></div>
              <div className="row border-b border-neutral-400/20 py-2"><dt>Emergency contact</dt><dd>{ec?.name || "Not added"}</dd></div>
              <div className="row border-b border-neutral-400/20 py-2"><dt>Relation</dt><dd>{ec?.relation || "—"}</dd></div>
              <div className="row py-2"><dt>Emergency phone</dt><dd>{ec?.phone || "—"}</dd></div>
            </dl>
          </section>
        </div>
      )}
      {tab === "onboarding" && onb && (
        <section className="panel grid gap-3">
          <div className="row flex-wrap gap-2">
            <div>
              <h2>Onboarding checklist</h2>
              <p>Complete your profile, upload required documents, and acknowledge company policies.</p>
            </div>
            <Link to="/documents" className="btn-outline"><FiUpload /> My Documents</Link>
          </div>
          {onb.autoSteps.map((s) => (
            <div className="onb-step" key={s.key}>
              <span className={s.completed ? "text-emerald-600" : "text-slate-400"}>
                {s.completed ? <FiCheckCircle /> : <FiCircle />}
              </span>
              <div className="grow">
                <strong>{s.title}</strong>
                <p>{s.description}</p>
              </div>
              {badge(s.completed ? "Completed" : "Pending")}
            </div>
          ))}
          {onb.checklist.map((item) => (
            <div className="onb-step" key={item._id}>
              {item.owner === "Employee" ? (
                <button
                  type="button"
                  className="btn-outline px-2 py-1"
                  disabled={busyItem === item._id}
                  onClick={() => handleToggle(item)}
                  aria-label={(item.completed ? "Reopen " : "Complete ") + item.title}
                >
                  {item.completed ? <FiCheckCircle className="text-emerald-600" /> : <FiCircle />}
                </button>
              ) : (
                <span className={item.completed ? "text-emerald-600" : "text-slate-400"}>
                  {item.completed ? <FiCheckCircle /> : <FiCircle />}
                </span>
              )}
              <div className="grow">
                <strong>{item.title}</strong>
                <p>{item.description || ("Handled by " + item.owner)}</p>
              </div>
              <span className="badge">{item.owner}</span>
            </div>
          ))}
        </section>
      )}
      {tab === "history" && (
        <section className="panel">
          <h2 className="mb-4">Employment & salary history</h2>
          {loadingHist ? (
            <div className="space-y-3"><span className="skeleton h-12" /><span className="skeleton h-12" /></div>
          ) : !history.length ? (
            <p>No career or salary changes recorded yet.</p>
          ) : (
            <div className="timeline">
              {history.map((h) => (
                <div className="timeline-item" key={h._id}>
                  <span className="timeline-dot" />
                  <div className="grow">
                    <div className="row flex-wrap gap-2">
                      <strong>{h.type}</strong>
                      <span className="text-xs text-slate-500">{formatDate(h.effectiveDate)}</span>
                    </div>
                    {(h.fromValue || h.toValue) && (
                      <p className="mt-0.5">
                        {h.fromValue ? h.fromValue + " → " : ""}
                        <strong>{h.toValue}</strong>
                      </p>
                    )}
                    {h.reason && <p className="text-xs mt-0.5">{h.reason}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
