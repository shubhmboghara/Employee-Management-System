import { employees as staffApi } from "../../api/employeeApi"
import { can } from "../../utils/rbac"
import { useState, useId } from "react"
import { FiChevronDown, FiClock, FiFileText, FiUsers, FiCreditCard } from "react-icons/fi"
import { documents, previewFile, saveContact, reviews, drafts } from "../../api/workflowApi"
import Table, { badge, formatDate, formatDateTime, formatMonth, inr } from "../Table/Table"
import "./Workflow.css"

const day = 86400000
const categories = ["Identity", "Education", "Employment"]
const remaining = (file, today) =>
  file.expiry ? (Date.parse(file.expiry) - Date.parse(today)) / day : Infinity
const idOf = (record) => record.employee?._id || record.employee

function Panel({ title, caption, icon: Icon, children }) {
  return (
    <details className="panel workflow">
      <summary>
        <Icon aria-hidden="true" />
        <span>
          {title}
          <span>{caption}</span>
        </span>
        <FiChevronDown aria-hidden="true" />
      </summary>
      <div className="workflow-body">{children}</div>
    </details>
  )
}

function History({ rows, admin }) {
  return (
    <Table
      rows={rows}
      emptyText="No recorded changes yet"
      limit={6}
      columns={{
        createdAt: (r) => formatDateTime(r.createdAt),
        ...(admin ? { employee: null } : {}),
        action: null,
        detail: null,
        actor: null,
      }}
    />
  )
}

function Upload({ run, today, category }) {
  const [busy, setBusy] = useState(false)
  const [error, fail] = useState("")
  const helpId = useId()
  async function upload(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const file = data.get("document")
    if (!file || !["image/jpeg", "image/png"].includes(file.type) || file.size > 2097152)
      return fail("Choose a JPEG or PNG up to 2 MB")
    setBusy(true)
    try {
      await run(() => documents.create(data), "Document submitted for review")
    } catch (e) {
      fail(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="grid gap-4" onSubmit={upload}>
      <p id={helpId}>JPEG or PNG · Up to 2 MB. A new upload replaces this document and needs verification.</p>
      <input type="hidden" name="category" value={category} />
      <label>
        Document image
        <input type="file" name="document" required accept="image/jpeg,image/png" aria-describedby={helpId} />
      </label>
      <label>
        Expiry date (optional)
        <input type="date" name="expiry" min={today} />
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="primary relative" disabled={busy} aria-busy={busy}>
        Submit document{busy && <span aria-hidden="true" className="action-progress" />}
      </button>
    </form>
  )
}

function People({
  admin,
  staff,
  user,
  today,
  contacts,
  documents: files,
  history,
  run,
  edit,
  notify,
}) {
  const [id, select] = useState("")
  const people = admin ? staff : [user]
  const person = people.find((row) => row._id === id) || people[0]
  if (!person) return null
  const contact = contacts.find((c) => c.employee === person._id)
  const records = files.filter((file) => file.employee === person._id)
  const checks = [
    ["Account activated", person.verified],
    ["Profile photo", person.image],
    ["Phone and address", person.phone && person.address],
    ["Emergency contact", contact],
    ...categories
      .slice(0, 2)
      .map((name) => [
        name + " verified",
        records.some(
          (file) =>
            file.category === name && file.status === "Verified" && remaining(file, today) >= 0,
        ),
      ]),
  ]
  const percent = Math.round((checks.filter(([, done]) => done).length / checks.length) * 100)
  const days = Math.floor((Date.parse(today) - Date.parse(person.joiningDate)) / day)
  const expiring = files.filter((file) => remaining(file, today) <= 30)
  const pending = files.filter((file) => file.status === "Pending")
  async function preview(file) {
    try {
      const { image, version } = await previewFile(file._id)
      const src = "data:image/jpeg;base64," + image
      const decide = (status) =>
        edit({
          title: status === "Verified" ? "Verify document?" : "Reject document",
          note: person.name + " · " + file.category,
          fields: status === "Rejected" ? ["feedback:textarea:Reason"] : [],
          submit: (data) => documents.update(file._id, { ...data, version, status }),
        })
      edit({
        title: file.category + " · " + person.name,
        content: (
          <div className="grid gap-4">
            <img alt={file.category + " document preview"} src={src} className="document-preview" />
            <div className="flex gap-2 flex-wrap">
              <a className="btn-outline" href={src} download={file.category + ".jpg"}>
                Download
              </a>
              {admin && user._id !== person._id && file.status === "Pending" && (
                <>
                  <button type="button" className="primary" onClick={() => decide("Verified")}>
                    Verify
                  </button>
                  <button type="button" className="btn-danger" onClick={() => decide("Rejected")}>
                    Reject
                  </button>
                </>
              )}
            </div>
          </div>
        ),
      })
    } catch (e) {
      notify(e.message)
    }
  }
  return (
    <Panel
      title="Onboarding & documents"
      icon={FiFileText}
      caption={
        (admin ? pending.length + " awaiting verification" : percent + "% complete") +
        " · " +
        expiring.length +
        " expired or due within 30 days"
      }
    >
      {admin && (
        <label>
          Employee
          <select value={person._id} onChange={(e) => select(e.target.value)}>
            {people.map((row) => (
              <option key={row._id} value={row._id}>
                {row.name} · {row.employeeId}
              </option>
            ))}
          </select>
        </label>
      )}
      {admin && (pending.length > 0 || expiring.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {files
            .filter((f) => pending.includes(f) || expiring.includes(f))
            .map((f) => (
              <button type="button" key={f._id} className="btn-outline" onClick={() => select(f.employee)}>
                {people.find((row) => row._id === f.employee)?.name} · {f.category} ·{" "}
                {expiring.includes(f) ? "Check expiry" : "Pending"}
              </button>
            ))}
        </div>
      )}
      <div className="pairs">
        <div className="workflow-box">
          <h2>
            {person.name} · {percent === 100 ? "Complete" : percent + "%"}
          </h2>
          <p>
            {days >= 0 ? days + " days of service" : "Joining soon"} ·{" "}
            {formatDate(person.joiningDate)}
          </p>
          <progress value={percent} max="100" aria-label="Onboarding progress" />
          {checks.map(([name, done]) => (
            <div key={name}>
              <span aria-hidden="true">{done ? "✓ " : "○ "}</span>
              <span className="sr-only">{done ? "Completed: " : "Incomplete: "}</span>
              {name}
            </div>
          ))}
        </div>
        <div className="workflow-box">
          <h2>Emergency contact</h2>
          {contact ? (
            <>
              <div>
                {contact.name} · {contact.relationship}
              </div>
              <p>{contact.phone}</p>
            </>
          ) : (
            <p>Not provided</p>
          )}
          {!admin && (
            <button type="button"
              className="btn-outline"
              onClick={() =>
                edit({
                  title: "Emergency contact",
                  initial: contact,
                  fields: ["name", "relationship", "phone:tel"],
                  submit: saveContact,
                })
              }
            >
              {contact ? "Edit contact" : "Add contact"}
            </button>
          )}
        </div>
      </div>
      {categories.map((category) => {
        const file = records.find((row) => row.category === category)
        const left = file && remaining(file, today)
        return (
          <div key={category} className="row flex-wrap workflow-line">
            <div>
              <strong>{category}</strong>{" "}
              {file
                ? badge(file.status)
                : category === "Employment"
                  ? " · Optional"
                  : " · Required"}
              {file?.expiry && (
                <p className={left <= 30 ? "text-red-700" : ""}>
                  {left < 0 ? "Expired" : "Expires"} {formatDate(file.expiry)}
                </p>
              )}
              {file?.feedback && <p>{file.feedback}</p>}
            </div>
            <div className="flex gap-2">
              {file && (
                <button type="button" className="btn-outline" onClick={() => preview(file)}>
                  Preview
                </button>
              )}
              {!admin && (
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() =>
                    edit({
                      title: "Upload · " + category,
                      content: <Upload {...{ category, run, today }} />,
                    })
                  }
                >
                  {file ? "Replace" : "Upload"}
                </button>
              )}
            </div>
          </div>
        )
      })}
      <h2>Employment history</h2>
      <History
        rows={history.filter(
          (e) => idOf(e) === person._id && ["career", "salary"].includes(e.area),
        )}
      />
    </Panel>
  )
}

function Requests({ admin, user, reviews: all, kind, edit, leaves, today }) {
  const rows = all.filter((r) => r.kind === kind)
  const attendance = kind === "Attendance"
  const decide = (row, status) =>
    edit({
      title: status === "Approved" ? "Approve request?" : "Reject request",
      note: row.employee.name + " · " + formatDate(row.date) + " · " + row.reason,
      fields: status === "Rejected" ? ["feedback:textarea:Reason"] : [],
      action: status === "Approved" ? "Approve" : "Reject",
      submit: (data) => reviews.update(row._id, { ...data, status }),
    })
  const options = leaves.filter(
    (l) =>
      l.status === "Approved" &&
      l.start > today &&
      !rows.some((r) => r.leave === l._id && r.status === "Pending"),
  )
  return (
    <Panel
      icon={FiClock}
      title={attendance ? "Attendance corrections" : "Leave cancellations"}
      caption={
        rows.filter((r) => r.status === "Pending").length +
        " pending · " +
        rows.length +
        (rows.length === 1 ? " request" : " requests")
      }
    >
      {!admin &&
        (attendance || options.length ? (
          <button
            type="button"
            className="btn-outline justify-self-start"
            onClick={() =>
              edit({
                title: attendance ? "Correct a completed shift" : "Cancel approved leave",
                note: attendance
                  ? "Enter both times in IST, including any missing punch. Approval replaces the day's record."
                  : "Approval restores eligible leave days and removes linked attendance.",
                fields: attendance
                  ? [
                      "date:date",
                      "startTime:time:Check in",
                      "endTime:time:Check out",
                      "reason:textarea",
                    ]
                  : [
                      [
                        "leave",
                        options.map((l) => ({
                          _id: l._id,
                          name: l.type + " · " + l.start + " – " + l.end,
                        })),
                      ],
                      "reason:textarea",
                    ],
                action: "Submit request",
                submit: reviews.create,
              })
            }
          >
            {attendance ? "Request correction" : "Request cancellation"}
          </button>
        ) : (
          <p>No future approved leave available to cancel.</p>
        ))}
      <Table
        rows={rows}
        emptyText={attendance ? "No attendance corrections requested" : "No leave cancellations requested"}
        sortValues={{ leave: (r) => leaves.find((item) => item._id === r.leave)?.type || "" }}
        columns={{
          ...(admin ? { employee: null } : {}),
          date: (r) => formatDate(r.date),
          ...(attendance
            ? { shift: (r) => r.startTime + " – " + r.endTime }
            : {
                leave: (r) => {
                  const l = leaves.find((item) => item._id === r.leave)
                  return l && l.type + " through " + formatDate(l.end)
                },
              }),
          reason: null,
          status: (r) => badge(r.status),
          reviewer: null,
          feedback: null,
        }}
        actions={
          admin
            ? (r) =>
                r.status === "Pending" &&
                idOf(r) !== user._id && (
                  <>
                    <button type="button" className="btn-success" onClick={() => decide(r, "Approved")}>
                      Approve
                    </button>
                    <button type="button" className="btn-danger" onClick={() => decide(r, "Rejected")}>
                      Reject
                    </button>
                  </>
                )
            : undefined
        }
      />
    </Panel>
  )
}

function LeaveSummary({
  admin,
  team = [],
  leaves,
  attendance,
  leaveDays,
  history,
  today,
  holidays,
  settings,
  reviews,
}) {
  const [date, setDate] = useState(today)
  const [month, setMonth] = useState(today.slice(0, 7))
  const used = (leaveDays || attendance).filter((item) => item.leave && item.date.startsWith(month))
  const closed =
    holidays.find((h) => h.date === date)?.title ||
    (settings.weeklyOff.split(",").includes(String(new Date(date).getUTCDay())) && "Weekly off")
  const groups = new Map()
  for (const person of team.filter((row) => row.joiningDate <= date)) {
    const name = person.department?.name || "Unassigned"
    if (!groups.has(name))
      groups.set(name, { department: name, headcount: 0, away: 0, available: 0 })
    const row = groups.get(name)
    row.headcount++
    if (
      (leaveDays || attendance).some(
        (item) => item.date === date && item.leave && idOf(item) === person._id,
      )
    )
      row.away++
    row.available = closed ? 0 : row.headcount - row.away
  }
  return (
    <Panel
      title="Leave overview"
      icon={FiUsers}
      caption="Monthly usage, decisions and balance history"
    >
      {admin && (
        <>
          <label>
            Team availability · Based on approved leave
            <input type="date" value={date} onChange={(e) => setDate(e.target.value || today)} />
          </label>
          {closed && <p>{closed}</p>}
          <Table
            hideSearch
            rows={[...groups.values()]}
            columns={{
              department: null,
              headcount: null,
              away: null,
              available: null,
            }}
          />
        </>
      )}
      <label>
        Leave usage
        <input
          type="month"
          value={month}
          onChange={(e) =>
            setMonth(/^\d{4}-\d{2}$/.test(e.target.value) ? e.target.value : today.slice(0, 7))
          }
        />
      </label>
      <p>
        {used.length} approved leave {used.length === 1 ? "day" : "days"} · {formatMonth(month)}
      </p>
      <Table
        rows={leaves}
        emptyText="No leave requests yet"
        sortValues={{ period: (l) => l.start, timeline: (l) => l.createdAt }}
        columns={{
          ...(admin ? { employee: null } : {}),
          type: null,
          period: (l) => formatDate(l.start) + " – " + formatDate(l.end),
          daysInMonth: (l) => String(used.filter((item) => item.leave === l._id).length),
          timeline: (l) => (
            <div>
              <p>Submitted · {formatDateTime(l.createdAt)}</p>
              {l.decidedAt && (
                <p>
                  {l.decidedBy} ·{" "}
                  {l.status === "Cancelled" &&
                  reviews.some((r) => r.leave === l._id && r.status === "Approved")
                    ? "Approved"
                    : l.status}{" "}
                  · {formatDateTime(l.decidedAt)}
                </p>
              )}
              {!l.decidedAt && (
                <p>
                  {l.status} · {formatDateTime(l.updatedAt)}
                </p>
              )}
              {reviews
                .filter((r) => r.leave === l._id)
                .slice()
                .reverse()
                .map((r) => (
                  <p key={r._id}>
                    Cancellation · {r.status} · {formatDateTime(r.updatedAt)}
                  </p>
                ))}
            </div>
          ),
        }}
      />
      <h2>Balance history</h2>
      <History admin={admin} rows={history.filter((r) => r.area === "balance")} />
    </Panel>
  )
}

function Payroll({ employees, drafts: pending = [], salary, history, today, edit, user }) {
  const [month, setMonth] = useState(today.slice(0, 7))
  const prior = new Date(month + "-01")
  prior.setUTCMonth(prior.getUTCMonth() - 1)
  const previous = prior.toISOString().slice(0, 7)
  const records = salary.filter((r) => r.month === month)
  const net = (rows) => rows.reduce((sum, r) => sum + r.net, 0)
  const change = net(records) - net(salary.filter((r) => r.month === previous))
  function decide(row, decision) {
    edit({
      title: decision === "Approve" ? "Approve & finalize payroll?" : "Discard draft?",
      note: row.name + " · " + formatMonth(row.month) + " · " + inr(row.net),
      action: decision,
      submit: () => drafts.update(row._id, { decision }),
    })
  }
  return (
    <Panel
      title="Payroll review"
      icon={FiCreditCard}
      caption={pending.length + " drafts awaiting review · Monthly comparison"}
    >
      <label>
        Processing month
        <input
          type="month"
          value={month}
          max={today.slice(0, 7)}
          onChange={(e) =>
            setMonth(/^\d{4}-\d{2}$/.test(e.target.value) ? e.target.value : today.slice(0, 7))
          }
        />
      </label>
      <div className="workflow-box">
        <h2>
          {formatMonth(month)} · {inr(net(records))} finalized
        </h2>
        <p>
          {pending.filter((r) => r.month === month).length} drafts · {records.length} finalized ·{" "}
          {records.filter((r) => r.status === "Paid").length} paid
        </p>
        <p>
          {change > 0 ? "+" : ""}
          {inr(change)} compared with {formatMonth(previous)}
        </p>
      </div>
      <h2>Drafts · All months</h2>
      <p>
        Employees receive the payslip only after approval. A different payroll administrator or
        super admin can finalize a draft.
      </p>
      <Table
        rows={pending}
        emptyText="No drafts awaiting approval"
        columns={{
          employeeId: null,
          name: null,
          month: (r) => formatMonth(r.month),
          basicSalary: (r) => inr(r.basicSalary),
          allowances: (r) => inr(r.allowances),
          bonus: (r) => inr(r.bonus),
          deductions: (r) => inr(r.deductions),
          net: (r) => inr(r.net),
        }}
        actions={(r) => (
          <>
            {(user.isSuperAdmin || r.preparedBy !== user._id) && (
              <button type="button" className="btn-success" onClick={() => decide(r, "Approve")}>
                Approve
              </button>
            )}
            <button type="button" className="btn-danger" onClick={() => decide(r, "Discard")}>
              Discard
            </button>
          </>
        )}
      />
      <div className="row flex-wrap">
        <h2>Salary revisions</h2>
        {can(user, "employees") && (
          <button
            type="button"
            className="btn-outline"
            onClick={() =>
              edit({
                title: "Revise basic salary",
                note: "Applies to future drafts. Finalized payslips stay unchanged.",
                fields: [
                  ["employee", employees.filter((e) => e.active)],
                  "basicSalary:number:New basic salary",
                ],
                renderFooter: ({ employee }) => {
                  const target = employees.find((e) => e._id === employee)
                  return target && <p>Current basic salary · {inr(target.basicSalary)}</p>
                },
                submit: ({ employee, basicSalary }) => staffApi.update(employee, { basicSalary }),
              })
            }
          >
            Revise salary
          </button>
        )}
      </div>
      <History admin rows={history.filter((e) => e.area === "salary")} />
    </Panel>
  )
}

export default function Workflow(props) {
  const { section, admin, user, history = [] } = props
  if (!props.reviews) return null
  if (section === (admin ? "employees" : "profile")) return <People {...props} />
  if (section === "attendance") return <Requests {...props} kind="Attendance" />
  if (section === "leaves")
    return (
      <div className="leave-tools">
        <LeaveSummary {...props} />
        <Requests {...props} kind="Leave cancellation" />
      </div>
    )
  if (section === "salary" && admin) return <Payroll {...props} />
  if (section === "settings" && admin && user.isSuperAdmin)
    return (
      <Panel
        title="Audit log"
        icon={FiClock}
        caption="Account, permission, attendance, leave and payroll activity"
      >
        <History admin rows={history} />
      </Panel>
    )
  return null
}
