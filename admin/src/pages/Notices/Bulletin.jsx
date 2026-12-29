import { useState } from "react"
import { FiRadio, FiClock, FiEdit2, FiTrash2, FiSearch } from "react-icons/fi"
import { formatDate, formatDateTime } from "../../components/Table/Table"
import "./Bulletin.css"

export default function Bulletin({ rows, open, remove }) {
  const [query, search] = useState("")
  const [selected, select] = useState("")
  const matches = rows.filter(r => [r.title, r.message, formatDate(r.createdAt)].join(" ")
    .toLowerCase().includes(query.trim().toLowerCase()))
  const current = matches.find(r => r._id === selected) || matches[0]
  return (
    <div className="bulletin">
      <section className="panel bulletin-list">
        <div className="row">
          <h2>Notice board</h2>
          <span>{matches.length}</span>
        </div>
        <label className="bulletin-search">
          <FiSearch aria-hidden="true" />
          <input type="search" aria-label="Search announcements" placeholder="Search announcements…"
            value={query} onChange={e => { search(e.target.value); select("") }} />
        </label>
        <div className="bulletin-items">
          {matches.map(row => (
            <button type="button" key={row._id} aria-pressed={row === current} onClick={() => select(row._id)}>
              <span className="flex gap-2 items-center">
                <time dateTime={row.createdAt}>{formatDate(row.createdAt)}</time>
                {row === rows[0] && <b>Latest</b>}
              </span>
              <strong className="line-clamp-2">{row.title}</strong>
              <span className="truncate">{row.message}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="panel bulletin-reader" aria-live="polite">
        <div className="flex gap-3 items-center">
          <FiRadio aria-hidden="true" className="bulletin-symbol" />
          <div><strong>Company notice</strong><p>All employees</p></div>
        </div>
        {current ? (
          <article>
            <h2>{current.title}</h2>
            <p className="flex items-center gap-2"><FiClock aria-hidden="true" />{formatDateTime(current.createdAt)} IST</p>
            <div className="whitespace-pre-wrap">{current.message}</div>
            {open && <div className="flex gap-2 flex-wrap">
              <button type="button" className="btn-outline" onClick={() => open(current)}><FiEdit2 aria-hidden="true" />Edit</button>
              <button type="button" className="btn-danger" onClick={() => remove(current)}><FiTrash2 aria-hidden="true" />Delete</button>
            </div>}
          </article>
        ) : (
          <div className="py-8">
            <h2>{rows.length ? "No matching announcements" : "No announcements yet"}</h2>
            {rows.length ? <button type="button" className="btn-outline mt-4" onClick={() => search("")}>Clear search</button>
              : <p>{open ? "Use Add announcement to publish your first update." : "Company updates will appear here."}</p>}
          </div>
        )}
      </section>
    </div>
  )
}
