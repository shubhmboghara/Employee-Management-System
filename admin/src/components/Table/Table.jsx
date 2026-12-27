import { useState, useMemo } from "react"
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
function Avatar({ user }) {
  const [broken, setBroken] = useState(false)
  if (user?.image && !broken)
    return <img alt="" src={user.image} onError={() => setBroken(true)} />
  return <b className="avatar">{user?.name?.[0] || "?"}</b>
}
export const person = (user) => (
  <div className="flex items-center gap-3">
    <Avatar user={user} />
    <div>
      {user.name}
      <p>{user.employeeId}</p>
    </div>
  </div>
)
const hiddenKeys = new Set([
  "image",
  "isSuperAdmin",
  "manager",
  "permissions",
  "active",
  "verified",
  "createdAt",
  "updatedAt",
])
const formatDetail = (key, value) => {
  if (key === "basicSalary") return inr(value)
  if (key.endsWith("Date") && typeof value === "string") return formatDate(value)
  if (Array.isArray(value)) return value.join(", ") || "—"
  return value?.name ?? String(value)
}
export function Details({ record }) {
  return (
    <dl>
      {Object.entries(record)
        .filter(([key, value]) => !key.startsWith("_") && value != null && !hiddenKeys.has(key))
        .map(([key, value]) => (
          <div key={key} className="row border-b border-neutral-400/20 py-2">
            <dt>{label(key)}</dt>
            <dd>{formatDetail(key, value)}</dd>
          </div>
        ))}
    </dl>
  )
}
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
  if (!rows.length && !query)
    return (
      <section className="panel">
        <p role="status" className="record-empty">{emptyText}</p>
      </section>
    )
  const current = Math.min(page, Math.max(0, Math.ceil(filtered.length / limit) - 1))
  const startIdx = filtered.length ? current * limit + 1 : 0
  const endIdx = Math.min(filtered.length, (current + 1) * limit)
  return (
    <section className="panel">
      {!hideSearch && (
        <div className="row mb-4 record-search">
          <input
            className="max-w-xs"
            placeholder="Search records…"
            aria-label="Search"
            value={query}
            onChange={(e) => {
              search(e.target.value)
              go(0)
            }}
          />
          <p className="whitespace-nowrap">
            {filtered.length
              ? filtered.length > limit
                ? "Showing " + startIdx + "–" + endIdx + " of " + filtered.length
                : filtered.length + (filtered.length === 1 ? " record" : " records")
              : "0 records"}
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
            {keys.map((key) => <option key={key} value={key}>{label(key)}</option>)}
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
                    {label(k)} {sort === k ? (direction === 1 ? "↑" : "↓") : ""}
                  </button>
                </th>
              ))}
              {actions && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {filtered.slice(current * limit, (current + 1) * limit).map((row, i) => (
              <tr key={row._id || (row.date || "") + "-" + (row.employee?._id || i)}>
                {Object.entries(columns).map(([key, render]) => (
                  <td key={key} data-label={label(key)}>{renderCell(row, key, render)}</td>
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
        <p role="status" className="record-empty">{query.trim() ? "No matching records" : emptyText}</p>
      )}
      {filtered.length > limit && (
        <div className="row mt-4 record-pages">
          <button type="button" className="btn-outline" disabled={!current} onClick={() => go(current - 1)}>
            Previous
          </button>
          <p className="whitespace-nowrap">
            Showing {startIdx}–{endIdx} of {filtered.length}
          </p>
          <button
            type="button"
            className="btn-outline"
            disabled={endIdx >= filtered.length}
            onClick={() => go(current + 1)}
          >
            Next
          </button>
        </div>
      )}
    </section>
  )
}
