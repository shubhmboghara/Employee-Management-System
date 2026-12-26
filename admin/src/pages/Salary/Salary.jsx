import { useState, useEffect } from "react"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { FiDownload, FiEye, FiExternalLink, FiFileText, FiTrendingUp, FiCheck, FiEdit2, FiTrash2 } from "react-icons/fi"
import { salaries, downloadSlip, fetchSlipUrl, slipFilename } from "../../api/salaryApi"
import { getSalaryRevisions, createSalaryRevision } from "../../api/hrmsApi"
import Table, { inr, badge, formatDate, formatMonth } from "../../components/Table/Table"
function SlipPreview({ row, notify }) {
  const [asset, setAsset] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    let active = true
    let createdUrl = ""
    setLoading(true)
    setError("")
    fetchSlipUrl(row)
      .then((res) => {
        createdUrl = res.url
        if (active) {
          setAsset(res)
          setLoading(false)
        } else URL.revokeObjectURL(res.url)
      })
      .catch((e) => {
        if (active) {
          setError(e.message || "Unable to load PDF preview")
          setLoading(false)
        }
      })
    return () => {
      active = false
      if (createdUrl) URL.revokeObjectURL(createdUrl)
    }
  }, [row._id])
  async function handleDownload() {
    setSaving(true)
    try {
      await downloadSlip(row, notify, asset)
    } finally {
      setSaving(false)
    }
  }
  const filename = asset?.filename || slipFilename(row)
  return (
    <>
      <div className="slip-hero">
        <div>
          <div className="slip-hero-title">
            {row.name} · {row.employeeId}
          </div>
          <div className="slip-hero-sub">
            {formatMonth(row.month)} ·{" "}
            {row.status === "Draft"
              ? "Draft — not yet visible to employee"
              : row.paidAt
                ? "Paid on " + formatDate(row.paidAt) + (row.paymentRef ? " · Ref: " + row.paymentRef : "")
                : "Finalized — payment pending"}
          </div>
        </div>
        <div className="slip-hero-right">
          <span>Net payable</span>
          <strong>{inr(row.net)}</strong>
        </div>
      </div>
      <div className="slip-breakdown">
        <div className="slip-kv"><span>Basic salary</span><strong>{inr(row.basicSalary)}</strong></div>
        <div className="slip-kv"><span>Allowances</span><strong>{inr(row.allowances)}</strong></div>
        <div className="slip-kv"><span>Bonus</span><strong>{inr(row.bonus)}</strong></div>
        <div className="slip-kv"><span>Gross earnings</span><strong>{inr(row.gross)}</strong></div>
        <div className="slip-kv"><span>Deductions</span><strong>{inr(row.deductions)}</strong></div>
        <div className="slip-kv"><span>Status</span><div className="mt-1">{badge(row.status)}</div></div>
      </div>
      {row.notes && <div className="note-box mb-3">{row.notes}</div>}
      <div className="slip-frame-wrap">
        {loading && (
          <div className="slip-frame delayed-placeholder p-8 space-y-6" role="status">
            <span className="skeleton w-1/3 h-6" />
            <span className="skeleton w-2/3" />
            <span className="skeleton h-24" />
          </div>
        )}
        {!loading && error && <div className="slip-loading"><p role="alert">{error}</p></div>}
        {!loading && !error && asset?.url && (
          <iframe className="slip-frame" title={"Salary slip " + filename} src={asset.url + "#toolbar=0&navpanes=0&view=FitH"} />
        )}
      </div>
      <div className="detail-footer">
        <span className="slip-file-pill"><FiFileText size={14} /> {filename}</span>
        <div className="slip-actions">
          {asset?.url && (
            <a className="btn-outline" href={asset.url} target="_blank" rel="noreferrer">
              <FiExternalLink /> Open PDF
            </a>
          )}
          <button type="button" className="primary" disabled={saving || loading} onClick={handleDownload}>
            <FiDownload /> {saving ? "Saving…" : "Download PDF"}
          </button>
        </div>
      </div>
    </>
  )
}
const monthAt = (today, n) =>
  new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1 - n, 1)).toISOString().slice(0, 7)
export default function Salary({ employees = [], salary = [], edit, notify, title, today }) {
  const [tab, setTab] = useState("payroll")
  const [statusFilter, setStatusFilter] = useState("All")
  const [overviewMonth, setOverviewMonth] = useState(
    () => [...salary].sort((a, b) => b.month.localeCompare(a.month))[0]?.month || today.slice(0, 7),
  )
  const [revisions, setRevisions] = useState([])
  const [loadingRev, setLoadingRev] = useState(false)
  const [downloading, setDownloading] = useState("")
  useEffect(() => {
    if (tab !== "revisions") return
    let active = true
    setLoadingRev(true)
    getSalaryRevisions()
      .then((res) => {
        if (active) setRevisions(res)
      })
      .catch((e) => notify(e.message))
      .finally(() => {
        if (active) setLoadingRev(false)
      })
    return () => {
      active = false
    }
  }, [tab, employees])
  const draftRows = salary.filter((r) => r.status === "Draft")
  const paidRows = salary.filter((r) => r.status === "Paid")
  const pendingRows = salary.filter((r) => r.status === "Pending")
  const paidTotal = paidRows.reduce((sum, r) => sum + (r.net || 0), 0)
  const pendingTotal = pendingRows.reduce((sum, r) => sum + (r.net || 0), 0)
  const latest = [...salary].sort((a, b) => b.month.localeCompare(a.month))[0]
  const visible = statusFilter === "All" ? salary : salary.filter((r) => r.status === statusFilter)
  const comparison = Array.from({ length: 6 }, (_, i) => {
    const m = monthAt(today, 5 - i)
    const rows = salary.filter((r) => r.month === m)
    return {
      month: m,
      label: formatMonth(m),
      Net: rows.reduce((s, r) => s + (r.net || 0), 0),
      Gross: rows.reduce((s, r) => s + (r.gross || 0), 0),
      Deductions: rows.reduce((s, r) => s + (r.deductions || 0), 0),
    }
  })
  const curExp = comparison[5]?.Net || 0
  const prevExp = comparison[4]?.Net || 0
  const deltaPct = prevExp > 0 ? Math.round(((curExp - prevExp) / prevExp) * 100) : null
  const ovRows = salary.filter((r) => r.month === overviewMonth)
  const ovProcessedIds = new Set(ovRows.map((r) => String(r.employee?._id || r.employee)))
  const eligible = employees.filter((e) => e.active && (!e.joiningDate || e.joiningDate.slice(0, 7) <= overviewMonth))
  const missingEmps = eligible.filter((e) => !ovProcessedIds.has(String(e._id)))
  async function slip(row) {
    setDownloading(row._id)
    try {
      await downloadSlip(row, notify)
    } finally {
      setDownloading("")
    }
  }
  function openPreview(row) {
    edit({
      title: "Salary slip · " + formatMonth(row.month),
      className: "modal-wide",
      content: <SlipPreview row={row} notify={notify} />,
    })
  }
  function generate(prefill = {}) {
    const active = employees.filter((e) => e.active)
    edit({
      title: "Generate salary",
      fields: [
        ["employee", active],
        "month:month",
        ["status", ["Draft", "Pending"], "Initial stage"],
        "allowances:number:Allowances:optional",
        "bonus:number:Bonus:optional",
        "deductions:number:Deductions:optional",
        "notes:textarea:Notes:optional",
      ],
      initial: { allowances: 0, bonus: 0, deductions: 0, status: "Draft", ...prefill },
      validate: (data) => {
        const emp = active.find((e) => e._id === data.employee)
        if (!emp) return "Select an employee"
        if (today && data.month > today.slice(0, 7)) return "Cannot generate salary for a future month"
        if (emp.joiningDate && data.month < emp.joiningDate.slice(0, 7))
          return "Month precedes joining date"
        const gross = (emp.basicSalary || 0) + Number(data.allowances || 0) + Number(data.bonus || 0)
        if (gross > 1e9) return "Gross salary exceeds maximum allowed amount"
        if (Number(data.deductions || 0) > gross) return "Deductions exceed gross salary"
        return ""
      },
      renderFooter: (data) => {
        const emp = active.find((e) => e._id === data.employee)
        const basic = emp?.basicSalary || 0
        const gross = basic + Number(data.allowances || 0) + Number(data.bonus || 0)
        const net = gross - Number(data.deductions || 0)
        return (
          <div className="note-box flex flex-wrap justify-between gap-2">
            <span>Basic: <strong>{inr(basic)}</strong></span>
            <span>Gross: <strong>{inr(gross)}</strong></span>
            <span>Net: <strong>{inr(net)}</strong></span>
          </div>
        )
      },
      action: "Generate",
      submit: (data) =>
        salaries.create({
          ...data,
          allowances: Number(data.allowances || 0),
          bonus: Number(data.bonus || 0),
          deductions: Number(data.deductions || 0),
        }),
    })
  }
  function editDraft(row) {
    edit({
      title: "Edit draft · " + row.name + " (" + formatMonth(row.month) + ")",
      fields: [
        "allowances:number:Allowances:optional",
        "bonus:number:Bonus:optional",
        "deductions:number:Deductions:optional",
        "notes:textarea:Notes:optional",
      ],
      initial: row,
      validate: (data) => {
        const gross = (row.basicSalary || 0) + Number(data.allowances || 0) + Number(data.bonus || 0)
        if (Number(data.deductions || 0) > gross) return "Deductions exceed gross salary"
        return ""
      },
      renderFooter: (data) => {
        const gross = (row.basicSalary || 0) + Number(data.allowances || 0) + Number(data.bonus || 0)
        return (
          <div className="note-box flex flex-wrap justify-between gap-2">
            <span>Basic: <strong>{inr(row.basicSalary)}</strong></span>
            <span>Gross: <strong>{inr(gross)}</strong></span>
            <span>Net: <strong>{inr(gross - Number(data.deductions || 0))}</strong></span>
          </div>
        )
      },
      action: "Save draft",
      submit: (data) =>
        salaries.update(row._id, {
          allowances: Number(data.allowances || 0),
          bonus: Number(data.bonus || 0),
          deductions: Number(data.deductions || 0),
          notes: data.notes || "",
        }),
    })
  }
  function openRevisionModal() {
    edit({
      title: "New salary revision",
      fields: [
        ["employee", employees],
        "newSalary:number:New basic salary",
        "effectiveDate:date:Effective date",
        "reason:textarea:Reason",
      ],
      initial: { effectiveDate: today },
      action: "Save revision",
      message: "Salary revised and history updated",
      submit: (data) =>
        createSalaryRevision(data.employee, {
          newSalary: Number(data.newSalary),
          effectiveDate: data.effectiveDate,
          reason: data.reason,
        }),
    })
  }
  return (
    <>
      <div className="page-head">
        <h1>{title || "Salary Management"}</h1>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-outline" onClick={openRevisionModal}>
            <FiTrendingUp /> Revise salary
          </button>
          <button type="button" className="primary" onClick={() => generate()}>
            + Generate salary
          </button>
        </div>
      </div>
      <div className="salary-summary">
        <div className="salary-stat">
          <span>Drafts</span>
          <strong>{draftRows.length}</strong>
          <p>{inr(draftRows.reduce((s, r) => s + (r.net || 0), 0))} awaiting finalize</p>
        </div>
        <div className="salary-stat paid">
          <span>Total paid</span>
          <strong>{inr(paidTotal)}</strong>
          <p>{paidRows.length} paid slip(s)</p>
        </div>
        <div className="salary-stat pending">
          <span>Finalized / pending</span>
          <strong>{inr(pendingTotal)}</strong>
          <p>{pendingRows.length} pending payout</p>
        </div>
      </div>
      <div className="tab-strip" role="tablist" aria-label="Payroll views">
        <button type="button" role="tab" aria-selected={tab === "payroll"} className={tab === "payroll" ? "active" : ""} onClick={() => setTab("payroll")}>
          Payroll records
        </button>
        <button type="button" role="tab" aria-selected={tab === "overview"} className={tab === "overview" ? "active" : ""} onClick={() => setTab("overview")}>
          Monthly overview & comparison
        </button>
        <button type="button" role="tab" aria-selected={tab === "revisions"} className={tab === "revisions" ? "active" : ""} onClick={() => setTab("revisions")}>
          Salary revisions
        </button>
      </div>
      {tab === "payroll" && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {["All", "Draft", "Pending", "Paid"].map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={statusFilter === s}
                className={statusFilter === s ? "primary" : "btn-outline"}
                onClick={() => setStatusFilter(s)}
              >
                {s === "Pending" ? "Finalized" : s} · {s === "All" ? salary.length : salary.filter((r) => r.status === s).length}
              </button>
            ))}
          </div>
          <div className="salary-table-wrap">
            <Table
              key={statusFilter}
              rows={visible}
              stickyActions
              searchKeys={["month", "employeeId", "name", "status", "paymentRef"]}
              emptyText="No salary records yet"
              columns={{
                month: (r) => <span className="whitespace-nowrap">{formatMonth(r.month)}</span>,
                employeeId: (r) => <span className="whitespace-nowrap">{r.employeeId}</span>,
                name: (r) => <span className="whitespace-nowrap">{r.name}</span>,
                gross: (r) => <span className="whitespace-nowrap">{inr(r.gross)}</span>,
                net: (r) => <strong className="whitespace-nowrap">{inr(r.net)}</strong>,
                status: (r) => badge(r.status === "Pending" ? "Pending" : r.status),
                paymentRef: (r) => <span className="whitespace-nowrap">{r.paymentRef || "—"}</span>,
                paidAt: (r) => <span className="whitespace-nowrap">{r.paidAt ? formatDate(r.paidAt) : "—"}</span>,
              }}
              actions={(row) => (
                <>
                  <button type="button" className="btn-outline" onClick={() => openPreview(row)}>
                    <FiEye /> Preview
                  </button>
                  <button type="button" className="btn-outline" disabled={downloading === row._id} onClick={() => slip(row)}>
                    <FiDownload /> {downloading === row._id ? "Saving…" : "PDF"}
                  </button>
                  {row.status === "Draft" && (
                    <>
                      <button type="button" className="btn-outline" onClick={() => editDraft(row)}>
                        <FiEdit2 /> Edit
                      </button>
                      <button
                        type="button"
                        className="btn-success"
                        onClick={() =>
                          edit({
                            title: "Finalize payroll · " + row.name + "?",
                            note: "Finalizing locks amounts, makes the slip visible to " + row.name + ", and emails the slip.",
                            action: "Finalize",
                            message: "Payroll finalized",
                            submit: () => salaries.update(row._id, { status: "Pending" }),
                          })
                        }
                      >
                        <FiCheck /> Finalize
                      </button>
                      <button
                        type="button"
                        className="btn-danger"
                        aria-label={"Delete draft " + row.name}
                        onClick={() =>
                          edit({
                            title: "Delete draft payroll?",
                            note: row.name + " · " + formatMonth(row.month),
                            action: "Delete",
                            submit: () => salaries.remove(row._id),
                          })
                        }
                      >
                        <FiTrash2 />
                      </button>
                    </>
                  )}
                  {row.status === "Pending" && (
                    <button
                      type="button"
                      className="btn-success"
                      onClick={() =>
                        edit({
                          title: "Mark " + row.name + " as paid?",
                          fields: ["paymentRef:text:Payment / UTR reference:optional"],
                          action: "Mark paid",
                          message: "Salary marked paid",
                          submit: (data) => salaries.update(row._id, data),
                        })
                      }
                    >
                      Mark paid
                    </button>
                  )}
                </>
              )}
            />
          </div>
        </>
      )}
      {tab === "overview" && (
        <div className="grid gap-5">
          <div className="tools">
            <label className="flex items-center gap-2">
              <span>Payroll month</span>
              <input type="month" value={overviewMonth} onChange={(e) => e.target.value && setOverviewMonth(e.target.value)} />
            </label>
            {deltaPct !== null && (
              <span className={"badge " + (deltaPct > 0 ? "Pending" : "Approved")}>
                MoM net: {deltaPct > 0 ? "+" : ""}{deltaPct}% vs {comparison[4]?.label}
              </span>
            )}
          </div>
          <div className="salary-summary">
            <div className="salary-stat">
              <span>Draft ({formatMonth(overviewMonth)})</span>
              <strong>{ovRows.filter((r) => r.status === "Draft").length}</strong>
              <p>{inr(ovRows.filter((r) => r.status === "Draft").reduce((s, r) => s + r.net, 0))}</p>
            </div>
            <div className="salary-stat pending">
              <span>Finalized ({formatMonth(overviewMonth)})</span>
              <strong>{ovRows.filter((r) => r.status === "Pending").length}</strong>
              <p>{inr(ovRows.filter((r) => r.status === "Pending").reduce((s, r) => s + r.net, 0))}</p>
            </div>
            <div className="salary-stat paid">
              <span>Paid ({formatMonth(overviewMonth)})</span>
              <strong>{ovRows.filter((r) => r.status === "Paid").length}/{eligible.length}</strong>
              <p>{missingEmps.length} employee(s) missing payroll</p>
            </div>
          </div>
          <section className="panel">
            <h2 className="mb-3">Month-to-month payroll comparison (INR)</h2>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparison}>
                  <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="var(--line)" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis width={54} tickLine={false} axisLine={false} fontSize={11} tickFormatter={(n) => n >= 1000 ? Math.round(n / 1000) + "k" : n} />
                  <Tooltip formatter={(val) => inr(val)} />
                  <Bar dataKey="Gross" fill="#a5b4fc" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Net" fill="#5c4cd9" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Deductions" fill="#ffaf70" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          {missingEmps.length > 0 && (
            <section className="panel">
              <h2 className="mb-3">Missing payroll for {formatMonth(overviewMonth)}</h2>
              <div className="detail-list">
                {missingEmps.map((emp) => (
                  <div className="detail-row" key={emp._id}>
                    <div>
                      <strong>{emp.name}</strong>
                      <p>{emp.employeeId} · Basic {inr(emp.basicSalary)}</p>
                    </div>
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => generate({ employee: emp._id, month: overviewMonth, status: "Draft" })}
                    >
                      Create draft
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
      {tab === "revisions" && (
        loadingRev ? (
          <section className="panel"><span className="skeleton h-16" /></section>
        ) : (
          <Table
            rows={revisions}
            searchKeys={["employee", "fromValue", "toValue", "reason", "actorName"]}
            emptyText="No salary revisions recorded yet"
            columns={{
              effectiveDate: (r) => <span className="whitespace-nowrap">{formatDate(r.effectiveDate)}</span>,
              employee: (r) => r.employee?.name || "—",
              previous: (r) => <span className="whitespace-nowrap">{r.fromValue || inr(r.fromAmount || 0)}</span>,
              revised: (r) => <strong className="whitespace-nowrap">{r.toValue || inr(r.toAmount || 0)}</strong>,
              change: (r) => {
                if (!r.fromAmount) return "—"
                const pct = Math.round((((r.toAmount || 0) - r.fromAmount) / r.fromAmount) * 100)
                return <span className={"badge " + (pct >= 0 ? "Approved" : "Rejected")}>{pct >= 0 ? "+" : ""}{pct}%</span>
              },
              reason: null,
              actorName: null,
            }}
          />
        )
      )}
    </>
  )
}
