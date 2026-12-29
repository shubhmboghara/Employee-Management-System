import { useState, useMemo } from "react"
import { FiSearch, FiInbox } from "react-icons/fi"
import { label } from "../Form/Form"

export const inr = (value) =>
  Number(value).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  })
export const formatDate = (value) => {
  if (!value) return "—"
  const d = new Date(value.length === 10 ? value + "T00:00:00Z" : value)
  return Number.isNaN(d.getTime())
    ? String(value)
    : d.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: value.length === 10 ? "UTC" : "Asia/Kolkata",
      })
}
export const formatMonth = (value) => {
  if (!value || !/^\d{4}-\d{2}$/.test(value)) return value || "—"
  const d = new Date(value + "-01T00:00:00Z")
  return d.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" })
}
export const formatDateTime = (value) => {
  if (!value) return "—"
  const d = new Date(value)
  return Number.isNaN(d.getTime())
    ? String(value)
    : d.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Kolkata",
      })
}
export const badge = (status) => {
  const s = String(status || "")
  return <span className={"badge " + s.split(" ")[0]}>{s}</span>
}
export function Avatar({ user }) {
  const [broken, setBroken] = useState(false)
  if (user?.image && !broken)
    return <img alt="" src={user.image} onError={() => setBroken(true)} />
  return (
    <b className="avatar" aria-hidden="true">
      {user?.name?.[0] || "?"}
    </b>
  )
}
export const person = (user) => (
  <div className="flex items-center gap-2.5 min-w-0">
    <Avatar user={user} />
    <div className="min-w-0">
      <div className="font-medium text-[var(--accent)] leading-tight truncate">{user.name}</div>
      {user.employeeId && (
        <p className="text-[11.5px] leading-tight mt-0.5 tabular-nums">{user.employeeId}</p>
      )}
    </div>
  </div>
)
const searchable = (row, keys) =>
  keys
    .map((k) => {
      const v = row[k]
      return v && typeof v === "object" ? (v.name ?? "") + " " + (v.employeeId ?? "") : String(v ?? "")
    })
    .join(" ")
    .toLowerCase()
const renderCell = (row, key, render) => {
  if (render) {
    const out = render(row)
    return out === false || out === null || out === undefined || out === "" ? "—" : out
  }
  const v = row[key]?.name ?? row[key]
  return v === null || v === undefined || v === "" ? "—" : v
}
export default function Table({
  rows,
  columns,
  actions,
  limit = 10,
  hideSearch = false,
  emptyText = "No records yet",
  stickyActions = false,
  searchKeys,
  sortValues = {},
  toolbar,
}) {
  const [query, search] = useState(""),
    [page, go] = useState(0),
    [sort, order] = useState(""),
    [direction, reverse] = useState(1)
  const keys = Object.keys(columns)
  const activeSearchKeys = searchKeys || keys
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q ? rows.filter((row) => searchable(row, activeSearchKeys).includes(q)) : [...rows]
    if (sort) {
      const value = (row) => {
        if (sortValues[sort]) return sortValues[sort](row)
        if (row[sort]?.name !== undefined) return row[sort].name
        if (row[sort] !== undefined) return row[sort]
        return typeof columns[sort] === "function" ? String(columns[sort](row) ?? "") : ""
      }
      list.sort(
        (a, b) =>
          direction * String(value(a)).localeCompare(String(value(b)), undefined, { numeric: true }),
      )
    }
    return list
  }, [rows, query, sort, direction, keys.join("|"), activeSearchKeys.join("|")])
  if (!rows.length && !query && !toolbar)
    return (
      <section className="panel">
        <div role="status" className="record-empty">
          <FiInbox aria-hidden="true" className="text-[var(--muted)]" size={20} />
          <p>{emptyText}</p>
        </div>
      </section>
    )
  const totalPages = Math.max(1, Math.ceil(filtered.length / limit))
  const current = Math.min(page, totalPages - 1)
  const startIdx = filtered.length ? current * limit + 1 : 0
  const endIdx = Math.min(filtered.length, (current + 1) * limit)
  return (
    <section className="panel panel-table">
      {(!hideSearch || toolbar) && (
        <div className="row flex-wrap record-search">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
            {!hideSearch && (
              <div className="record-search-wrap">
                <FiSearch aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Search records…"
                  aria-label="Search"
                  value={query}
                  onChange={(e) => {
                    search(e.target.value)
                    go(0)
                  }}
                />
              </div>
            )}
            {toolbar}
          </div>
          <p className="whitespace-nowrap text-[12px] tabular-nums" aria-live="polite">
            {filtered.length + (filtered.length === 1 ? " record" : " records")}
          </p>
        </div>
      )}
      {filtered.length > 1 && (
        <div className="record-sort">
          <select
            aria-label="Sort records by"
            value={sort}
            onChange={(e) => {
              order(e.target.value)
              reverse(1)
              go(0)
            }}
          >
            <option value="">Sort by…</option>
            {keys.map((key) => (
              <option key={key} value={key}>
                {label(key)}
              </option>
            ))}
          </select>
          {sort && (
            <button
              className="btn-outline"
              type="button"
              aria-label={direction === 1 ? "Sort descending" : "Sort ascending"}
              onClick={() => {
                reverse(-direction)
                go(0)
              }}
            >
              {direction === 1 ? "↑" : "↓"}
            </button>
          )}
        </div>
      )}
      <div className="overflow-auto" hidden={!filtered.length}>
        <table className={stickyActions && actions ? "record-table table-sticky" : "record-table"}>
          <thead>
            <tr>
              {keys.map((k) => (
                <th
                  key={k}
                  aria-sort={sort === k ? (direction === 1 ? "ascending" : "descending") : "none"}
                >
                  <button
                    type="button"
                    onClick={() => {
                      go(0)
                      order(k)
                      reverse(k === sort ? -direction : 1)
                    }}
                  >
                    {label(k)}{" "}
                    {sort === k && <span aria-hidden="true">{direction === 1 ? "↑" : "↓"}</span>}
                  </button>
                </th>
              ))}
              {actions && <th className="text-right">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {filtered.slice(current * limit, (current + 1) * limit).map((row, i) => (
              <tr key={row._id || (row.date || "") + "-" + (row.employee?._id || i)}>
                {Object.entries(columns).map(([key, render]) => (
                  <td key={key} data-label={label(key)}>
                    {renderCell(row, key, render)}
                  </td>
                ))}
                {actions && (
                  <td>
                    <div className="record-actions">{actions(row)}</div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!filtered.length && (
        <div className="record-empty">
          <FiInbox aria-hidden="true" className="text-[var(--muted)]" size={20} />
          <p role="status">{query.trim() ? "No matching records" : emptyText}</p>
          {query && (
            <button
              type="button"
              className="btn-outline mt-1"
              onClick={() => {
                search("")
                go(0)
              }}
            >
              Clear search
            </button>
          )}
        </div>
      )}
      {filtered.length > limit && (
        <div className="row record-pages">
          <p className="whitespace-nowrap">
            Showing {startIdx}–{endIdx} of {filtered.length}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn-outline"
              disabled={!current}
              onClick={() => go(current - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn-outline"
              disabled={endIdx >= filtered.length}
              onClick={() => go(current + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
