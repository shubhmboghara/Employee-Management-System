import { FiSliders } from "react-icons/fi"
import "./print.css"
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
  const [more, setMore] = useState(false)
  const filterCount = [dept, id, query.trim()].filter(Boolean).length
  const earliest = (data.employees || [])
    .map((e) => e.joiningDate)
    .concat(data.today)
    .sort()[0]
  const { from, to } = ranges[type] ?? {
    from: type === "attendance" ? data.today.slice(0, 7) + "-01" : earliest,
    to: data.today,
  }
  const setRange = (change) =>
    setRanges((previous) => ({ ...previous, [type]: { from, to, ...change } }))
  useEffect(() => {
    let active = true
    getReports()
      .then((fresh) => {
        if (active && Array.isArray(fresh?.employees)) set(fresh)
      })
      .catch((e) => props.notify(e.message))
    return () => {
      active = false
    }
  }, [
    props.employees,
    props.attendance,
    props.leaves,
    props.salary,
    props.tasks,
    props.holidays,
    props.settings,
    props.today,
  ])
  const validRange = Boolean(from && to && from <= to)
  const valid =
    validRange && (type !== "attendance" || Date.parse(to) - Date.parse(from) < 366 * 86400000)
  const visibleEmployees = (data.employees || []).filter((e) => !dept || e.department?._id === dept)
  const rows = valid ? reportRows(data, type, from, to, dept, id, query) : []
  const noteMap = {
    employees: "Filtered by joining date",
    departments: "Filtered by joining date",
    tasks: "Filtered by deadline",
    leaves: "Filtered by date overlap",
    salary: "Filtered by payroll month",
    attendance: "Filtered by attendance date (max 366 days)",
  }
  return (
    <>
      <div className="tools report-filters">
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
        <button type="button" className="btn-outline" aria-expanded={more} aria-controls="report-scope"
          onClick={() => setMore(!more)}>
          <FiSliders aria-hidden="true" /> Filters{filterCount > 0 && " (" + filterCount + ")"}
        </button>
        <div className="flex items-center gap-2 ml-auto max-[720px]:ml-0">
          <button type="button" disabled={!rows.length} className="primary" onClick={() => exportCsv(type, rows)}>
            Export CSV
          </button>
          <button type="button" disabled={!rows.length} className="btn-outline" onClick={() => window.print()}>
            Print
          </button>
        </div>
      </div>
      <div id="report-scope" className="report-scope tools" hidden={!more}>
        <label>
          Department
          <select
            value={dept}
            onChange={(e) => {
              department(e.target.value)
              employee("")
            }}
          >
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
          <select value={id} onChange={(e) => employee(e.target.value)}>
            <option value="">All</option>
            {visibleEmployees.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex-[1_1_135px] max-[560px]:basis-full">
          Search
          <input
            value={query}
            placeholder="Search…"
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {filterCount > 0 && <button type="button" onClick={() => { department(""); employee(""); search("") }}>
          Clear filters
        </button>}
      </div>
      <section className="panel panel-table report-panel">
        <div className="print-summary">
          <div className="print-brand"><strong>EMS</strong>Internal report</div>
          <div className="print-title">
            <strong>{label(type)} report</strong>
            <span>{rows.length.toLocaleString("en-IN")} {rows.length === 1 ? "record" : "records"}</span>
          </div>
          <div>{[
            formatDate(from) + " – " + formatDate(to),
            data.departments.find(d => d._id === dept)?.name,
            visibleEmployees.find(e => e._id === id)?.name,
            query.trim() && "Search “" + query.trim() + "”",
            type === "salary" && "Amounts in INR",
          ].filter(Boolean).join("  ·  ")}</div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[var(--line)]">
          <div>
            <h2>
              {label(type)} · {formatDate(from)} – {formatDate(to)}
            </h2>
            <p className="text-[12px] mt-0.5">{noteMap[type] || ""}</p>
          </div>
          <span className="text-xs font-medium text-[var(--muted)] tabular-nums">
            {rows.length.toLocaleString("en-IN")} {rows.length === 1 ? "record" : "records"}
          </span>
        </div>
        {rows.length ? (
          <div className="overflow-auto">
            <table className="record-table">
              <thead>
                <tr>
                  {Object.keys(rows[0]).map((k) => (
                    <th key={k} data-column={k}>{k === "employeeId" ? "Employee ID" : label(k)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    {Object.entries(r).map(([k, v], j) => (
                      <td
                        key={j}
                        data-label={label(k)}
                        data-column={k}
                        className={k === "title" ? "min-w-48 whitespace-normal" : "whitespace-nowrap"}
                      >
                        {["date", "joiningDate", "start", "end", "deadline"].includes(k)
                          ? formatDate(v)
                          : k === "month"
                            ? formatMonth(v)
                            : ["net", "gross", "deductions"].includes(k)
                              ? v.toLocaleString("en-IN")
                              : v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="record-empty m-4" role={!validRange || !valid ? "alert" : "status"}>
            {!validRange
              ? "Check dates. End date must be on or after start date."
              : !valid
                ? "Attendance range must be within 366 days."
                : "No matching records"}
          </p>
        )}
      </section>
    </>
  )
}
