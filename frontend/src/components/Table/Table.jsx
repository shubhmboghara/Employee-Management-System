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
    : d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: value.length === 10 ? "UTC" : "Asia/Kolkata",
      })
}
export const badge = (status) => <span className={"badge " + status.split(" ")[0]}>{status}</span>
export const person = (user) => (
  <div className="flex items-center gap-3">
    {user.image ? <img alt="" src={user.image} /> : <b className="avatar">{user.name?.[0] || "?"}</b>}
    <div>
      {user.name}
      <p>{user.employeeId}</p>
    </div>
  </div>
)
const hiddenKeys = new Set([
  "image",
  "isSuperAdmin",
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
export default function Table({
  rows,
  columns,
  actions,
  limit = 10,
  hideSearch = false,
  emptyText = "No records yet",
}) {
  const [query, search] = useState(""),
    [page, go] = useState(0),
    [sort, order] = useState(""),
    [direction, reverse] = useState(1)
  const keys = Object.keys(columns)
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q ? rows.filter((row) => searchable(row, keys).includes(q)) : [...rows]
    if (sort) {
      const value = (row) => row[sort]?.name ?? row[sort] ?? ""
      list.sort(
        (a, b) =>
          direction * String(value(a)).localeCompare(String(value(b)), undefined, { numeric: true }),
      )
    }
    return list
  }, [rows, query, sort, direction])
  const current = Math.min(page, Math.max(0, Math.ceil(filtered.length / limit) - 1))
  return (
    <section className="panel">
      {!hideSearch && (
        <div className="row mb-4">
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
            {filtered.length} {filtered.length === 1 ? "record" : "records"}
          </p>
        </div>
      )}
      <div className="overflow-auto">
        <table>
          <thead>
            <tr>
              {keys.map((k) => (
                <th key={k}>
                  <button
                    onClick={() => {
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
                  <td key={key}>{render ? render(row) : (row[key]?.name ?? row[key] ?? "—")}</td>
                ))}
                {actions && (
                  <td>
                    <div className="flex">{actions(row)}</div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!filtered.length && (
        <p className="text-center py-8">{query.trim() ? "No matching records" : emptyText}</p>
      )}
      {filtered.length > limit && (
        <div className="row mt-4">
          <button disabled={!current} onClick={() => go(current - 1)}>
            Previous
          </button>
          {current + 1}
          <button
            disabled={(current + 1) * limit >= filtered.length}
            onClick={() => go(current + 1)}
          >
            Next
          </button>
        </div>
      )}
    </section>
  )
}
