import { useState } from "react"
import { label } from "../Form/Form"
export const inr = (value) =>
  Number(value).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  })
export const badge = (status) => <span className={"badge " + status.split(" ")[0]}>{status}</span>
export const person = (user) => (
  <div className="flex items-center gap-3">
    {user.image ? <img alt="" src={user.image} /> : <b className="avatar">{user.name[0]}</b>}
    <div>
      {user.name}
      <p>{user.employeeId}</p>
    </div>
  </div>
)
export function Details({ record }) {
  return (
    <dl>
      {Object.entries(record)
        .filter(([key, value]) => !key.startsWith("_") && value != null && key !== "image")
        .map(([key, value]) => (
          <div key={key} className="row border-b border-neutral-400/20 py-2">
            <dt>{label(key)}</dt>
            <dd>{value.name ?? String(value)}</dd>
          </div>
        ))}
    </dl>
  )
}
export default function Table({ rows, columns, actions, limit = 10 }) {
  const [query, search] = useState(""),
    [page, go] = useState(0),
    [sort, order] = useState(""),
    [direction, reverse] = useState(1)
  const filtered = rows.filter((row) =>
    JSON.stringify(row).toLowerCase().includes(query.toLowerCase()),
  )
  const value = (row) => row[sort]?.name ?? row[sort] ?? ""
  if (sort)
    filtered.sort(
      (a, b) =>
        direction * String(value(a)).localeCompare(String(value(b)), undefined, { numeric: true }),
    )
  const current = Math.min(page, Math.max(0, Math.ceil(filtered.length / limit) - 1))
  return (
    <section className="panel">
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
        <p>{filtered.length} records</p>
      </div>
      <div className="overflow-auto">
        <table>
          <thead>
            <tr>
              {Object.keys(columns).map((k) => (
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
              <tr key={row._id || i}>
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
      {!filtered.length && <p className="text-center py-8">No matching records</p>}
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
