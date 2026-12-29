import Workflow from "../../components/Workflow/Workflow"
import { drafts } from "../../api/workflowApi"
import { useState, useEffect } from "react"
import { FiDownload, FiEye, FiExternalLink, FiFileText } from "react-icons/fi"
import { salaries, downloadSlip, fetchSlipUrl, slipFilename } from "../../api/salaryApi"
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
        } else {
          URL.revokeObjectURL(res.url)
        }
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
            {formatMonth(row.month)} · {row.paidAt ? "Paid on " + formatDate(row.paidAt) : "Payment pending"}
          </div>
        </div>
        <div className="slip-hero-right">
          <span>Net payable</span>
          <strong>{inr(row.net)}</strong>
        </div>
      </div>
      <div className="slip-breakdown">
        <div className="slip-kv">
          <span>Basic salary</span>
          <strong>{inr(row.basicSalary)}</strong>
        </div>
        <div className="slip-kv">
          <span>Allowances</span>
          <strong>{inr(row.allowances)}</strong>
        </div>
        <div className="slip-kv">
          <span>Bonus</span>
          <strong>{inr(row.bonus)}</strong>
        </div>
        <div className="slip-kv">
          <span>Gross earnings</span>
          <strong>{inr(row.gross)}</strong>
        </div>
        <div className="slip-kv">
          <span>Deductions</span>
          <strong>{inr(row.deductions)}</strong>
        </div>
        <div className="slip-kv">
          <span>Status</span>
          <div className="mt-1">{badge(row.status)}</div>
        </div>
      </div>
      <div className="slip-frame-wrap">
        {loading && (
          <div className="slip-frame delayed-placeholder overflow-hidden p-4" role="status" aria-label="Preparing salary slip">
            <div className="mx-auto h-full aspect-[210/297] max-w-full bg-white p-5 space-y-4">
              <span className="skeleton w-1/4" />
              <span className="skeleton h-5 w-1/2" />
              <span className="skeleton w-2/3" />
              <span className="skeleton h-12" />
              {[1, 2, 3, 4, 5, 6].map(i => (
                <div key={i} className="row">
                  <span className="skeleton h-2 w-1/3" />
                  <span className="skeleton h-2 w-1/5" />
                </div>
              ))}
            </div>
          </div>
        )}
        {!loading && error && (
          <div className="slip-loading">
            <p role="alert">{error}</p>
          </div>
        )}
        {!loading && !error && asset?.url && (
          <iframe
            className="slip-frame"
            title={"Salary slip " + filename}
            src={asset.url + "#toolbar=0&navpanes=0&view=FitH"}
          />
        )}
      </div>
      <div className="detail-footer">
        <span className="slip-file-pill">
          <FiFileText size={14} aria-hidden="true" /> {filename}
        </span>
        <div className="slip-actions">
          {asset?.url && (
            <a className="btn-outline" href={asset.url} target="_blank" rel="noreferrer">
              <FiExternalLink aria-hidden="true" /> Open PDF
              <span className="sr-only"> (opens in new tab)</span>
            </a>
          )}
          <button
            type="button"
            className="primary"
            disabled={saving || loading}
            onClick={handleDownload}
          >
            <FiDownload aria-hidden="true" /> {saving ? "Saving…" : "Download PDF"}
          </button>
        </div>
      </div>
    </>
  )
}
export default function Salary(props) {
  const { admin, employees, salary = [], edit, notify, title, today } = props
  const [downloading, setDownloading] = useState("")
  const paidRows = salary.filter((r) => r.status === "Paid")
  const pendingRows = salary.filter((r) => r.status !== "Paid")
  const paidTotal = paidRows.reduce((sum, r) => sum + (r.net || 0), 0)
  const pendingTotal = pendingRows.reduce((sum, r) => sum + (r.net || 0), 0)
  const latest = [...salary].sort((a, b) => b.month.localeCompare(a.month))[0]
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
  function generate() {
    const active = (employees || []).filter((e) => e.active)
    edit({
      title: "Prepare salary draft",
      fields: [
        ["employee", active],
        "month:month",
        "allowances:number:Allowances:optional",
        "bonus:number:Bonus:optional",
        "deductions:number:Deductions:optional",
      ],
      initial: { allowances: 0, bonus: 0, deductions: 0 },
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
        const allow = Number(data.allowances || 0)
        const bonus = Number(data.bonus || 0)
        const ded = Number(data.deductions || 0)
        const gross = basic + allow + bonus
        const net = gross - ded
        return (
          <div className="note-box flex flex-wrap justify-between gap-2">
            <span>Basic: <strong>{inr(basic)}</strong></span>
            <span>Gross: <strong>{inr(gross)}</strong></span>
            <span>Net: <strong>{inr(net)}</strong></span>
          </div>
        )
      },
      action: "Save draft",
      message: "Draft saved. Open Payroll review to finalize.",
      submit: (data) =>
        drafts.create({
          ...data,
          allowances: Number(data.allowances || 0),
          bonus: Number(data.bonus || 0),
          deductions: Number(data.deductions || 0),
        }),
    })
  }
  return (
    <>
      {admin ? (
        <div className="page-head">
          <h1>{title || "Salary Management"}</h1>
          <button type="button" className="primary" onClick={generate}>
            + New salary draft
          </button>
        </div>
      ) : (
        latest && (
          <div className="flex justify-end">
            <button type="button" className="primary" onClick={() => openPreview(latest)}>
              <FiEye aria-hidden="true" /> Preview latest payslip ({formatMonth(latest.month)})
            </button>
          </div>
        )
      )}
      <div className="salary-summary">
        <div className="salary-stat">
          <span>Total payslips</span>
          <strong>{salary.length}</strong>
          <p>{latest ? "Latest: " + formatMonth(latest.month) : "No records yet"}</p>
        </div>
        <div className="salary-stat paid">
          <span>Total paid</span>
          <strong>{inr(paidTotal)}</strong>
          <p>{paidRows.length} {paidRows.length === 1 ? "paid slip" : "paid slips"}</p>
        </div>
        <div className="salary-stat pending">
          <span>Pending payout</span>
          <strong>{inr(pendingTotal)}</strong>
          <p>{pendingRows.length} {pendingRows.length === 1 ? "pending slip" : "pending slips"}</p>
        </div>
      </div>
      <div className="salary-table-wrap">
        <Table
          rows={salary}
          searchKeys={["month", "employeeId", "name", "status", "reference"]}
          emptyText="No salary records yet"
          sortValues={{
            employee: (r) => r.name || "",
            payment: (r) => r.paidAt || "",
          }}
          columns={{
            month: (r) => <span className="whitespace-nowrap">{formatMonth(r.month)}</span>,
            ...(admin
              ? {
                  employee: (r) => (
                    <div className="min-w-0">
                      <div className="font-medium text-[var(--accent)] leading-tight whitespace-nowrap">
                        {r.name}
                      </div>
                      <p className="text-[11px] leading-tight mt-0.5 tabular-nums whitespace-nowrap">
                        {r.employeeId}
                      </p>
                    </div>
                  ),
                }
              : {}),
            basicSalary: (r) => <span className="whitespace-nowrap tabular-nums">{inr(r.basicSalary)}</span>,
            ...(admin
              ? {}
              : {
                  allowances: (r) => <span className="whitespace-nowrap tabular-nums">{inr(r.allowances)}</span>,
                  bonus: (r) => <span className="whitespace-nowrap tabular-nums">{inr(r.bonus)}</span>,
                  deductions: (r) => <span className="whitespace-nowrap tabular-nums">{inr(r.deductions)}</span>,
                }),
            gross: (r) => <span className="whitespace-nowrap tabular-nums">{inr(r.gross)}</span>,
            net: (r) => <strong className="whitespace-nowrap tabular-nums">{inr(r.net)}</strong>,
            status: (r) => badge(r.status),
            payment: (r) => (
              <div className="min-w-0">
                <div className="whitespace-nowrap">{r.paidAt ? formatDate(r.paidAt) : "—"}</div>
                {r.reference && (
                  <p className="text-[11px] leading-tight mt-0.5 tabular-nums whitespace-nowrap">
                    {r.reference}
                  </p>
                )}
              </div>
            ),
          }}
          actions={(row) => (
            <>
              <button
                type="button"
                className="btn-outline"
                onClick={() => openPreview(row)}
              >
                <FiEye aria-hidden="true" /> Preview
              </button>
              <button
                type="button"
                className="btn-ghost"
                disabled={downloading === row._id}
                aria-busy={downloading === row._id}
                onClick={() => slip(row)}
                aria-label={"Download PDF slip for " + row.name + " " + formatMonth(row.month)}
              >
                <FiDownload aria-hidden="true" /> {downloading === row._id ? "Saving…" : "PDF"}
              </button>
              {admin && row.status !== "Paid" && (
                <button
                  type="button"
                  className="btn-success"
                  onClick={() =>
                    edit({
                      title: "Mark " + row.name + " as paid?",
                      action: "Mark paid",
                      fields: ["reference:text:Payment reference:optional"],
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
      <Workflow {...props} />
    </>
  )
}
