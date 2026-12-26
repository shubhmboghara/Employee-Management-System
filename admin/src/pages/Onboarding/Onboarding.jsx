import { useState, useEffect } from "react"
import { FiCheckCircle, FiCircle, FiPlus, FiTrash2 } from "react-icons/fi"
import {
  getOnboarding,
  addOnboardingItem,
  toggleOnboardingItem,
  deleteOnboardingItem,
} from "../../api/hrmsApi"
import Table, { badge, formatDate, person } from "../../components/Table/Table"
function ChecklistModal({ initialSummary, notify, onUpdated }) {
  const [summary, setSummary] = useState(initialSummary)
  const [busyId, setBusyId] = useState("")
  const [newTitle, setNewTitle] = useState("")
  const [newOwner, setNewOwner] = useState("Admin")
  const [adding, setAdding] = useState(false)
  async function reloadOne() {
    const fresh = await getOnboarding(summary.employee._id)
    setSummary(fresh)
    await onUpdated()
  }
  async function toggle(item) {
    setBusyId(item._id)
    try {
      await toggleOnboardingItem(item._id, !item.completed)
      await reloadOne()
    } catch (e) {
      notify(e.message)
    } finally {
      setBusyId("")
    }
  }
  async function remove(item) {
    setBusyId(item._id)
    try {
      await deleteOnboardingItem(item._id)
      notify("Checklist item removed")
      await reloadOne()
    } catch (e) {
      notify(e.message)
    } finally {
      setBusyId("")
    }
  }
  async function addItem(e) {
    e.preventDefault()
    if (!newTitle.trim()) return
    setAdding(true)
    try {
      await addOnboardingItem(summary.employee._id, {
        title: newTitle.trim(),
        owner: newOwner,
        required: true,
      })
      setNewTitle("")
      notify("Onboarding step added")
      await reloadOne()
    } catch (err) {
      notify(err.message)
    } finally {
      setAdding(false)
    }
  }
  return (
    <div className="grid gap-4">
      <div className="detail-summary">
        <div className="detail-stat">
          <span>Status</span>
          <strong>{summary.status}</strong>
        </div>
        <div className="detail-stat">
          <span>Overall</span>
          <strong>{summary.progress}%</strong>
        </div>
        <div className="detail-stat">
          <span>Profile</span>
          <strong>{summary.profile.percent}%</strong>
        </div>
        <div className="detail-stat">
          <span>Steps</span>
          <strong>{summary.requiredDone}/{summary.requiredTotal}</strong>
        </div>
      </div>
      <div className="track">
        <div style={{ width: summary.progress + "%", background: summary.progress === 100 ? "#10b981" : "var(--brand)" }} />
      </div>
      <div className="grid gap-2">
        <h3>Automated milestones</h3>
        {summary.autoSteps.map((step) => (
          <div className="onb-step" key={step.key}>
            <span className={step.completed ? "text-emerald-600" : "text-slate-400"}>
              {step.completed ? <FiCheckCircle /> : <FiCircle />}
            </span>
            <div className="grow">
              <strong>{step.title}</strong>
              <p>{step.description}</p>
            </div>
            {badge(step.completed ? "Completed" : "Pending")}
          </div>
        ))}
      </div>
      <div className="grid gap-2">
        <h3>Checklist tasks</h3>
        {summary.checklist.map((item) => (
          <div className="onb-step" key={item._id}>
            <button
              type="button"
              className="btn-outline px-2 py-1"
              disabled={busyId === item._id}
              aria-label={(item.completed ? "Mark incomplete: " : "Mark complete: ") + item.title}
              onClick={() => toggle(item)}
            >
              {item.completed ? <FiCheckCircle className="text-emerald-600" /> : <FiCircle />}
            </button>
            <div className="grow">
              <strong className={item.completed ? "line-through opacity-70" : ""}>{item.title}</strong>
              <p>{item.description || ("Owner: " + item.owner)}</p>
            </div>
            <span className="badge">{item.owner}</span>
            <button
              type="button"
              className="btn-danger px-2 py-1"
              disabled={busyId === item._id}
              aria-label={"Remove " + item.title}
              onClick={() => remove(item)}
            >
              <FiTrash2 />
            </button>
          </div>
        ))}
      </div>
      <form onSubmit={addItem} className="flex flex-wrap gap-2 border-t border-neutral-400/20 pt-3">
        <input
          className="grow min-w-44"
          placeholder="Add custom onboarding step…"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
        />
        <select aria-label="Owner" className="w-auto" value={newOwner} onChange={(e) => setNewOwner(e.target.value)}>
          <option value="Admin">Admin</option>
          <option value="Employee">Employee</option>
        </select>
        <button type="submit" className="primary" disabled={adding || !newTitle.trim()}>
          <FiPlus /> Add step
        </button>
      </form>
    </div>
  )
}
export default function Onboarding({ edit, notify, title }) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState("All")
  async function loadAll() {
    setLoading(true)
    try {
      setRows(await getOnboarding())
    } catch (e) {
      notify(e.message)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    loadAll()
  }, [])
  const completed = rows.filter((r) => r.status === "Completed").length
  const inProgress = rows.filter((r) => r.status === "In Progress").length
  const notStarted = rows.filter((r) => r.status === "Not Started").length
  const visible = filter === "All" ? rows : rows.filter((r) => r.status === filter)
  return (
    <>
      <div className="page-head">
        <h1>{title || "Onboarding"}</h1>
      </div>
      <div className="salary-summary">
        <div className="salary-stat">
          <span>Employees tracked</span>
          <strong>{rows.length}</strong>
          <p>{completed} completed</p>
        </div>
        <div className="salary-stat pending">
          <span>In progress</span>
          <strong>{inProgress}</strong>
          <p>Action required</p>
        </div>
        <div className="salary-stat">
          <span>Not started</span>
          <strong>{notStarted}</strong>
          <p>Awaiting activation</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {["All", "In Progress", "Not Started", "Completed"].map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={filter === s}
            className={filter === s ? "primary" : "btn-outline"}
            onClick={() => setFilter(s)}
          >
            {s} · {s === "All" ? rows.length : rows.filter((r) => r.status === s).length}
          </button>
        ))}
      </div>
      {loading ? (
        <section className="panel space-y-3"><span className="skeleton h-12" /><span className="skeleton h-12" /></section>
      ) : (
        <Table
          key={filter}
          rows={visible.map((r) => ({
            ...r,
            _id: r.employee._id,
            name: r.employee.name,
            department: r.employee.department?.name || "—",
          }))}
          stickyActions
          searchKeys={["name", "department", "status"]}
          emptyText="No employees matching this status"
          columns={{
            employee: (r) => person(r.employee),
            joiningDate: (r) => <span className="whitespace-nowrap">{formatDate(r.employee.joiningDate)}</span>,
            activated: (r) => badge(r.employee.verified ? "Active" : "Pending"),
            profile: (r) => (
              <div className="min-w-28">
                <div className="row text-xs mb-1"><span>{r.profile.percent}%</span><span>{r.profile.completed}/{r.profile.total}</span></div>
                <div className="track"><div style={{ width: r.profile.percent + "%", background: "var(--brand)" }} /></div>
              </div>
            ),
            documents: (r) => {
              const submitted = r.documents.filter((d) => d.submitted).length
              return <span className="whitespace-nowrap">{submitted}/{r.documents.length} required</span>
            },
            progress: (r) => (
              <div className="min-w-28">
                <div className="row text-xs mb-1"><strong>{r.progress}%</strong><span>{r.requiredDone}/{r.requiredTotal}</span></div>
                <div className="track"><div style={{ width: r.progress + "%", background: r.progress === 100 ? "#10b981" : "var(--brand)" }} /></div>
              </div>
            ),
            status: (r) => badge(r.status),
          }}
          actions={(r) => (
            <button
              type="button"
              className="btn-outline"
              onClick={() =>
                edit({
                  title: "Onboarding · " + r.employee.name,
                  className: "modal-wide",
                  content: <ChecklistModal initialSummary={r} notify={notify} onUpdated={loadAll} />,
                })
              }
            >
              Manage checklist
            </button>
          )}
        />
      )}
    </>
  )
}
