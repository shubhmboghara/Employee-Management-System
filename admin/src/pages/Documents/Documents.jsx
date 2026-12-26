import { useState, useEffect } from "react"
import { FiUpload, FiEye, FiDownload, FiTrash2, FiCheck, FiX, FiFileText, FiExternalLink } from "react-icons/fi"
import {
  documents as docApi,
  getDocuments,
  fetchDocumentAsset,
  downloadDocument,
} from "../../api/hrmsApi"
import Table, { badge, formatDate, person } from "../../components/Table/Table"
import { DOCUMENT_CATEGORIES, formatBytes, expiryInfo } from "../../utils/hrms"
function DocPreview({ doc, notify }) {
  const [asset, setAsset] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  useEffect(() => {
    let active = true
    let url = ""
    setLoading(true)
    setError("")
    fetchDocumentAsset(doc)
      .then((res) => {
        url = res.url
        if (active) {
          setAsset(res)
          setLoading(false)
        } else URL.revokeObjectURL(res.url)
      })
      .catch((e) => {
        if (active) {
          setError(e.message || "Unable to load preview")
          setLoading(false)
        }
      })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [doc._id])
  return (
    <>
      <div className="slip-breakdown">
        <div className="slip-kv">
          <span>Category</span>
          <strong>{doc.category}</strong>
        </div>
        <div className="slip-kv">
          <span>File size</span>
          <strong>{formatBytes(doc.size)}</strong>
        </div>
        <div className="slip-kv">
          <span>Status</span>
          <div className="mt-1">{badge(doc.status)}</div>
        </div>
        <div className="slip-kv">
          <span>Expiry</span>
          <strong>{doc.expiryDate ? formatDate(doc.expiryDate) : "No expiry"}</strong>
        </div>
      </div>
      {doc.verificationNote && <div className="note-box mb-3">{doc.verificationNote}</div>}
      <div className="slip-frame-wrap">
        {loading && (
          <div className="slip-frame delayed-placeholder p-8 space-y-4">
            <span className="skeleton w-1/3 h-6" />
            <span className="skeleton h-40" />
          </div>
        )}
        {!loading && error && (
          <div className="slip-loading">
            <p role="alert">{error}</p>
          </div>
        )}
        {!loading && !error && asset?.url && (
          asset.mimeType === "application/pdf" ? (
            <iframe
              className="slip-frame"
              title={doc.title}
              src={asset.url + "#toolbar=0&navpanes=0&view=FitH"}
            />
          ) : (
            <div className="doc-img-wrap">
              <img src={asset.url} alt={doc.title} />
            </div>
          )
        )}
      </div>
      <div className="detail-footer">
        <span className="slip-file-pill">
          <FiFileText size={14} /> {doc.fileName}
        </span>
        <div className="slip-actions">
          {asset?.url && (
            <a className="btn-outline" href={asset.url} target="_blank" rel="noreferrer">
              <FiExternalLink /> Open
            </a>
          )}
          <button
            type="button"
            className="primary"
            disabled={loading || !!error}
            onClick={() => downloadDocument(doc, notify, asset)}
          >
            <FiDownload /> Download
          </button>
        </div>
      </div>
    </>
  )
}
function UploadDocForm({ employees, onDone, notify }) {
  const [file, setFile] = useState(null)
  const [title, setTitle] = useState("")
  const [category, setCategory] = useState("ID Proof")
  const [employee, setEmployee] = useState("")
  const [expiryDate, setExpiryDate] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function submit(e) {
    e.preventDefault()
    if (!title.trim()) return setError("Enter a document title")
    if (!employee) return setError("Select an employee")
    if (!file) return setError("Choose a PDF, JPEG, or PNG file")
    if (file.size > 5 * 1024 * 1024) return setError("File must be 5 MB or smaller")
    if (!["application/pdf", "image/jpeg", "image/png"].includes(file.type))
      return setError("Only PDF, JPEG, or PNG files are allowed")
    setBusy(true)
    setError("")
    try {
      const fd = new FormData()
      fd.append("employee", employee)
      fd.append("title", title.trim())
      fd.append("category", category)
      if (expiryDate) fd.append("expiryDate", expiryDate)
      fd.append("file", file)
      await docApi.create(fd)
      notify?.("Document uploaded")
      await onDone()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <label className="col-span-full">
        Employee <span className="text-red-500">*</span>
        <select value={employee} onChange={(e) => setEmployee(e.target.value)} required>
          <option value="">Select employee…</option>
          {employees.map((e) => (
            <option key={e._id} value={e._id}>
              {e.name} ({e.employeeId})
            </option>
          ))}
        </select>
      </label>
      <label>
        Document title <span className="text-red-500">*</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Aadhaar Card" required />
      </label>
      <label>
        Category <span className="text-red-500">*</span>
        <select value={category} onChange={(e) => setCategory(e.target.value)} required>
          {DOCUMENT_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        Expiry date (optional)
        <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
      </label>
      <label>
        File (PDF / JPEG / PNG, max 5 MB) <span className="text-red-500">*</span>
        <input
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          required
        />
      </label>
      {error && <p role="alert" className="col-span-full">{error}</p>}
      <div className="col-span-full flex justify-end gap-2">
        <button type="submit" className="primary" disabled={busy}>
          <FiUpload /> {busy ? "Uploading…" : "Upload document"}
        </button>
      </div>
    </form>
  )
}
export default function Documents({ employees = [], edit, run, notify, today, title }) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [category, setCategory] = useState("")
  const [status, setStatus] = useState("")
  const [expiry, setExpiry] = useState("")
  async function loadDocs() {
    setLoading(true)
    try {
      setRows(await getDocuments())
    } catch (e) {
      notify(e.message)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    loadDocs()
  }, [])
  const pendingCount = rows.filter((d) => d.status === "Pending").length
  const verifiedCount = rows.filter((d) => d.status === "Verified").length
  const expiringCount = rows.filter((d) => ["expired", "expiring"].includes(d.expiryState)).length
  const filtered = rows.filter((d) => {
    if (category && d.category !== category) return false
    if (status && d.status !== status) return false
    if (expiry === "alert" && !["expired", "expiring"].includes(d.expiryState)) return false
    if (expiry && expiry !== "alert" && d.expiryState !== expiry) return false
    return true
  })
  const openUpload = () =>
    edit({
      title: "Upload employee document",
      content: (
        <UploadDocForm
          employees={employees}
          notify={notify}
          onDone={async () => {
            edit(null)
            await loadDocs()
          }}
        />
      ),
    })
  const verifyModal = (doc, nextStatus) =>
    edit({
      title: (nextStatus === "Verified" ? "Verify" : "Reject") + " · " + doc.title,
      note: (doc.employee?.name || "Employee") + " · " + doc.category,
      fields: nextStatus === "Rejected" ? ["verificationNote:textarea:Rejection reason"] : ["verificationNote:textarea:Note:optional"],
      action: nextStatus === "Verified" ? "Verify" : "Reject",
      reload: false,
      submit: async (values) => {
        await docApi.update(doc._id, { status: nextStatus, ...values })
        await loadDocs()
      },
    })
  return (
    <>
      <div className="page-head">
        <h1>{title || "Documents"}</h1>
        <button type="button" className="primary" onClick={openUpload}>
          <FiUpload /> Upload document
        </button>
      </div>
      <div className="salary-summary">
        <div className="salary-stat">
          <span>Total documents</span>
          <strong>{rows.length}</strong>
          <p>{verifiedCount} verified</p>
        </div>
        <div className="salary-stat pending">
          <span>Awaiting verification</span>
          <strong>{pendingCount}</strong>
          <p>Review required</p>
        </div>
        <div className="salary-stat">
          <span>Expiring / expired</span>
          <strong>{expiringCount}</strong>
          <p>Within 30 days or past</p>
        </div>
      </div>
      <div className="tools">
        <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {DOCUMENT_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option>Pending</option>
          <option>Verified</option>
          <option>Rejected</option>
        </select>
        <select aria-label="Expiry" value={expiry} onChange={(e) => setExpiry(e.target.value)}>
          <option value="">All expiry states</option>
          <option value="alert">Expiring / Expired</option>
          <option value="expiring">Expiring soon (30d)</option>
          <option value="expired">Expired</option>
        </select>
      </div>
      {loading ? (
        <section className="panel space-y-3">
          <span className="skeleton h-6 w-1/3" />
          <span className="skeleton h-12" />
          <span className="skeleton h-12" />
        </section>
      ) : (
        <Table
          rows={filtered}
          stickyActions
          searchKeys={["title", "category", "fileName", "status", "employee"]}
          emptyText="No documents uploaded yet"
          columns={{
            employee: (d) => (d.employee ? person(d.employee) : "—"),
            title: (d) => (
              <div>
                <strong>{d.title}</strong>
                <p>{d.fileName} · {formatBytes(d.size)}</p>
              </div>
            ),
            category: null,
            expiryDate: (d) => {
              const info = expiryInfo(d.expiryDate, today)
              return (
                <div className="whitespace-nowrap">
                  <div>{d.expiryDate ? formatDate(d.expiryDate) : "—"}</div>
                  {info.tone === "expired" && <span className="badge Rejected">Expired</span>}
                  {info.tone === "expiring" && <span className="badge Pending">{info.label}</span>}
                </div>
              )
            },
            status: (d) => (
              <div>
                {badge(d.status)}
                {d.verificationNote && <p className="text-xs mt-1 max-w-44 break-words">{d.verificationNote}</p>}
              </div>
            ),
          }}
          actions={(d) => (
            <>
              <button
                type="button"
                className="btn-outline"
                onClick={() =>
                  edit({
                    title: d.title,
                    className: "modal-wide",
                    content: <DocPreview doc={d} notify={notify} />,
                  })
                }
              >
                <FiEye /> Preview
              </button>
              <button
                type="button"
                className="btn-outline"
                onClick={() => downloadDocument(d, notify)}
              >
                <FiDownload />
              </button>
              {d.status !== "Verified" && (
                <button
                  type="button"
                  className="btn-success"
                  onClick={() => verifyModal(d, "Verified")}
                >
                  <FiCheck /> Verify
                </button>
              )}
              {d.status !== "Rejected" && (
                <button
                  type="button"
                  className="btn-danger"
                  onClick={() => verifyModal(d, "Rejected")}
                >
                  <FiX /> Reject
                </button>
              )}
              <button
                type="button"
                className="btn-danger"
                aria-label={"Delete " + d.title}
                onClick={() =>
                  edit({
                    title: "Delete document?",
                    note: d.title + " (" + (d.employee?.name || "") + ")",
                    action: "Delete",
                    reload: false,
                    submit: async () => {
                      await docApi.remove(d._id)
                      await loadDocs()
                    },
                  })
                }
              >
                <FiTrash2 />
              </button>
            </>
          )}
        />
      )}
    </>
  )
}
