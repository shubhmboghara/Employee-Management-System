import { useState, useEffect } from "react"
import { FiDownload, FiEye, FiExternalLink, FiFileText } from "react-icons/fi"
import { downloadSlip, fetchSlipUrl, slipFilename } from "../../api/salaryApi"
import { getSalaryRevisions } from "../../api/hrmsApi"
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
          <div className="slip-hero-title">{row.name} · {row.employeeId}</div>
          <div className="slip-hero-sub">
            {formatMonth(row.month)} ·{" "}
            {row.paidAt
              ? "Paid on " + formatDate(row.paidAt) + (row.paymentRef ? " · Ref: " + row.paymentRef : "")
              : "Payment pending"}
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
export default function Salary({ salary = [], edit, notify }) {
  const [tab, setTab] = useState("slips")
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
  }, [tab])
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
  return (
    <>
      <div className="row flex-wrap gap-3">
        <div className="tab-strip" role="tablist" aria-label="Salary views">
          <button type="button" role="tab" aria-selected={tab === "slips"} className={tab === "slips" ? "active" : ""} onClick={() => setTab("slips")}>
            My payslips
          </button>
          <button type="button" role="tab" aria-selected={tab === "revisions"} className={tab === "revisions" ? "active" : ""} onClick={() => setTab("revisions")}>
            Salary revisions
          </button>
        </div>
        {latest && (
          <button type="button" className="primary" onClick={() => openPreview(latest)}>
            <FiEye /> Preview latest payslip ({formatMonth(latest.month)})
          </button>
        )}
      </div>
      <div className="salary-summary">
        <div className="salary-stat">
          <span>Total payslips</span>
          <strong>{salary.length}</strong>
          <p>{latest ? "Latest: " + formatMonth(latest.month) : "No records yet"}</p>
        </div>
        <div className="salary-stat paid">
          <span>Total paid</span>
          <strong>{inr(paidTotal)}</strong>
          <p>{paidRows.length} paid slip(s)</p>
        </div>
        <div className="salary-stat pending">
          <span>Pending payout</span>
          <strong>{inr(pendingTotal)}</strong>
          <p>{pendingRows.length} pending slip(s)</p>
        </div>
      </div>
      {tab === "slips" ? (
        <div className="salary-table-wrap">
          <Table
            rows={salary}
            stickyActions
            searchKeys={["month", "status", "paymentRef"]}
            emptyText="No salary records yet"
            columns={{
              month: (r) => <span className="whitespace-nowrap">{formatMonth(r.month)}</span>,
              basicSalary: (r) => <span className="whitespace-nowrap">{inr(r.basicSalary)}</span>,
              allowances: (r) => <span className="whitespace-nowrap">{inr(r.allowances)}</span>,
              bonus: (r) => <span className="whitespace-nowrap">{inr(r.bonus)}</span>,
              deductions: (r) => <span className="whitespace-nowrap">{inr(r.deductions)}</span>,
              gross: (r) => <span className="whitespace-nowrap">{inr(r.gross)}</span>,
              net: (r) => <strong className="whitespace-nowrap">{inr(r.net)}</strong>,
              status: (r) => badge(r.status),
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
              </>
            )}
          />
        </div>
      ) : loadingRev ? (
        <section className="panel"><span className="skeleton h-16" /></section>
      ) : (
        <Table
          rows={revisions}
          hideSearch
          emptyText="No salary revisions recorded yet"
          columns={{
            effectiveDate: (r) => <span className="whitespace-nowrap">{formatDate(r.effectiveDate)}</span>,
            previous: (r) => <span className="whitespace-nowrap">{r.fromValue || inr(r.fromAmount || 0)}</span>,
            revised: (r) => <strong className="whitespace-nowrap">{r.toValue || inr(r.toAmount || 0)}</strong>,
            reason: null,
          }}
        />
      )}
    </>
  )
}
