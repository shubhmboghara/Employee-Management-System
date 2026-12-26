import { useState, useEffect } from "react"
import { getAuditLogs } from "../../api/hrmsApi"
import { badge, formatDateTime } from "../../components/Table/Table"
const MODULES = ["", "employees", "attendance", "leaves", "salary", "documents", "onboarding", "rbac", "settings"]
const fmtVal = (v) => (v === null || v === undefined || v === "" ? "—" : String(v))
export default function AuditLogs({ edit, notify, title }) {
  const [data, setData] = useState({ items: [], total: 0, page: 0, limit: 25 })
  const [module, setModule] = useState("")
  const [q, setQ] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  async function loadLogs(nextPage = page) {
    setLoading(true)
    try {
      setData(await getAuditLogs({ module, q, from, to, page: nextPage, limit: 25 }))
    } catch (e) {
      notify(e.message)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    const timer = setTimeout(() => loadLogs(page), 150)
    return () => clearTimeout(timer)
  }, [module, q, from, to, page])
  const startIdx = data.total ? data.page * data.limit + 1 : 0
  const endIdx = Math.min(data.total, (data.page + 1) * data.limit)
  return (
    <>
      <div className="page-head">
        <h1>{title || "Audit Logs"}</h1>
        <p>{data.total} event(s)</p>
      </div>
      <div className="tools">
        <select
          aria-label="Module"
          value={module}
          onChange={(e) => {
            setModule(e.target.value)
            setPage(0)
          }}
        >
          <option value="">All modules</option>
          {MODULES.filter(Boolean).map((m) => (
            <option key={m} value={m}>
              {m[0].toUpperCase() + m.slice(1)}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label="From date"
          value={from}
          onChange={(e) => {
            setFrom(e.target.value)
            setPage(0)
          }}
        />
        <input
          type="date"
          aria-label="To date"
          value={to}
          onChange={(e) => {
            setTo(e.target.value)
            setPage(0)
          }}
        />
        <input
          className="flex-[1_1_180px]"
          placeholder="Search actor, action, target…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(0)
          }}
        />
      </div>
      <section className="panel">
        {loading ? (
          <div className="space-y-3"><span className="skeleton h-10" /><span className="skeleton h-10" /><span className="skeleton h-10" /></div>
        ) : !data.items.length ? (
          <p className="text-center py-8">No matching audit events</p>
        ) : (
          <div className="overflow-auto">
            <table className="record-table">
              <thead>
                <tr>
                  <th>Time (IST)</th>
                  <th>Actor</th>
                  <th>Module</th>
                  <th>Summary</th>
                  <th>Changes</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((log) => (
                  <tr key={log._id}>
                    <td data-label="Time" className="whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                    <td data-label="Actor">
                      <div>
                        <strong>{log.actorName}</strong>
                        <p>{log.actorRole}</p>
                      </div>
                    </td>
                    <td data-label="Module">{badge(log.module)}</td>
                    <td data-label="Summary">{log.summary}</td>
                    <td data-label="Changes">
                      {log.changes?.length ? (
                        <div className="flex flex-wrap gap-1">
                          {log.changes.slice(0, 2).map((c, idx) => (
                            <span key={idx} className="audit-diff">
                              {c.field}: {fmtVal(c.from)} → {fmtVal(c.to)}
                            </span>
                          ))}
                          {log.changes.length > 2 && <span className="badge">+{log.changes.length - 2}</span>}
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td data-label="Details">
                      <button
                        type="button"
                        className="btn-outline"
                        onClick={() =>
                          edit({
                            title: "Audit event · " + log.action,
                            content: (
                              <div className="grid gap-3">
                                <div className="detail-summary">
                                  <div className="detail-stat"><span>Actor</span><strong>{log.actorName}</strong></div>
                                  <div className="detail-stat"><span>Role</span><strong>{log.actorRole}</strong></div>
                                  <div className="detail-stat"><span>Module</span><strong>{log.module}</strong></div>
                                </div>
                                <p><strong>When:</strong> {formatDateTime(log.createdAt)} IST</p>
                                <p><strong>Target:</strong> {log.targetLabel || log.targetType || "—"}</p>
                                <p><strong>Summary:</strong> {log.summary}</p>
                                {log.changes?.length > 0 && (
                                  <div className="detail-list">
                                    {log.changes.map((c, i) => (
                                      <div className="detail-row" key={i}>
                                        <strong>{c.field}</strong>
                                        <div className="detail-row-meta">
                                          <span>{fmtVal(c.from)} → <strong>{fmtVal(c.to)}</strong></span>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ),
                          })
                        }
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data.total > data.limit && (
          <div className="row mt-4 record-pages">
            <button type="button" className="btn-outline" disabled={!data.page} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <p>Showing {startIdx}–{endIdx} of {data.total}</p>
            <button type="button" className="btn-outline" disabled={endIdx >= data.total} onClick={() => setPage(page + 1)}>
              Next
            </button>
          </div>
        )}
      </section>
    </>
  )
}
