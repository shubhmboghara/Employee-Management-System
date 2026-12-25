import { useState, useEffect } from "react"
import { reportRows, exportCsv } from "../../utils/reports"
import { getReports } from "../../api/reportApi"
import { label } from "../../components/Form/Form"
import { formatDate, formatMonth } from "../../components/Table/Table"
export default function Reports(props) {
  const [data, set] = useState(props),
    [type, choose] = useState("employees"),
    [ranges, setRanges] = useState({}),
    [dept, department] = useState(""),
    [id, employee] = useState(""),
    [query, search] = useState("")
  const earliest = props.employees
    .map((e) => e.joiningDate)
    .concat(props.today)
    .sort()[0]
  const { from, to } = ranges[type] ?? {
    from: type === "attendance" ? props.today.slice(0, 7) + "-01" : earliest,
    to: props.today,
  }
  const setRange = (change) =>
    setRanges((previous) => ({ ...previous, [type]: { from, to, ...change } }))
  useEffect(() => {
    getReports()
      .then(set)
      .catch((e) => props.notify(e.message))
  }, [])
  const valid =
    from &&
    to &&
    from <= to &&
    (type !== "attendance" || Date.parse(to) - Date.parse(from) <= 366 * 86400000)
  const rows = valid ? reportRows(data, type, from, to, dept, id, query) : []
  return (
    <>
      <div className="tools">
        <label>
          Report
          <select value={type} onChange={(e) => choose(e.target.value)}>
            {["employees", "attendance", "leaves", "salary", "departments", "tasks"].map((t) => (
              <option value={t} key={t}>
                {label(t)}
              </option>
            ))}
          </select>
        </label>
        <label>
          From
          <input type="date" value={from} onChange={(e) => setRange({ from: e.target.value })} />
        </label>
        <label>
          To
          <input type="date" value={to} onChange={(e) => setRange({ to: e.target.value })} />
        </label>
        <label>
          Department
          <select onChange={(e) => department(e.target.value)}>
            <option value="">All</option>
            {data.departments.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Employee
          <select onChange={(e) => employee(e.target.value)}>
            <option value="">All</option>
            {data.employees.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Search
          <input
            placeholder="Search name, ID, department…"
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <button disabled={!rows.length} className="primary" onClick={() => exportCsv(type, rows)}>
          Export CSV
        </button>
        <button disabled={!rows.length} onClick={() => window.print()}>
          Print
        </button>
      </div>
      <section className="panel overflow-auto">
        <h2>
          {label(type)} · {formatDate(from)} – {formatDate(to)}
        </h2>
        <p>
          {type === "departments" || type === "employees"
            ? "Filtered by joining date"
            : type === "tasks"
              ? "Filtered by deadline"
              : ""}
        </p>
        {rows.length ? (
          <table>
            <thead>
              <tr>
                {Object.keys(rows[0]).map((k) => (
                  <th key={k}>{label(k)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  {Object.entries(r).map(([k, v], j) => (
                    <td key={j} className="whitespace-nowrap">
                      {["date", "joiningDate", "start", "end", "deadline"].includes(k)
                        ? formatDate(v)
                        : k === "month"
                          ? formatMonth(v)
                          : v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>
            {valid
              ? "No matching records"
              : "Check dates. Attendance range must be within one year."}
          </p>
        )}
      </section>
    </>
  )
}
