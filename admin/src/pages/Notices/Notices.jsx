import { useState } from "react"
import * as notices from "../../api/noticeApi"
import { formatDate } from "../../components/Table/Table"

const getGoodFridayDate = (year) => {
  const y = Number(year)
  const a = y % 19
  const b = Math.floor(y / 100)
  const c = y % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  const easter = new Date(Date.UTC(y, month - 1, day))
  easter.setUTCDate(easter.getUTCDate() - 2)
  return easter.toISOString().slice(0, 10)
}

const getPublicHolidays = (year) => {
  const y = Number(year)
  const holidays = [
    { title: "New Year's Day", date: `${y}-01-01` },
    { title: "Makar Sankranti / Pongal", date: `${y}-01-14` },
    { title: "Republic Day", date: `${y}-01-26` },
    { title: "Good Friday", date: getGoodFridayDate(y) },
    { title: "Dr. B.R. Ambedkar Jayanti", date: `${y}-04-14` },
    { title: "Maharashtra / Labour Day", date: `${y}-05-01` },
    { title: "Independence Day", date: `${y}-08-15` },
    { title: "Gandhi Jayanti", date: `${y}-10-02` },
    { title: "Christmas Day", date: `${y}-12-25` },
  ]

  const indianFmt = new Intl.DateTimeFormat("en-u-ca-indian", {
    month: "numeric",
    day: "numeric",
  })
  const hijriFmt = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
    month: "numeric",
    day: "numeric",
  })

  const seenTitles = new Set(holidays.map((h) => h.title))
  for (let d = new Date(Date.UTC(y, 0, 1)); d.getUTCFullYear() === y; d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = d.toISOString().slice(0, 10)
    const indParts = Object.fromEntries(indianFmt.formatToParts(d).map((p) => [p.type, p.value]))
    const hijriParts = Object.fromEntries(hijriFmt.formatToParts(d).map((p) => [p.type, p.value]))

    if (indParts.month === "1" && indParts.day === "1" && !seenTitles.has("Indian Saka New Year (Chaitra 1)")) {
      holidays.push({ title: "Indian Saka New Year (Chaitra 1)", date: iso })
      seenTitles.add("Indian Saka New Year (Chaitra 1)")
    }
    if (hijriParts.month === "10" && hijriParts.day === "1" && !seenTitles.has("Eid-ul-Fitr")) {
      holidays.push({ title: "Eid-ul-Fitr", date: iso })
      seenTitles.add("Eid-ul-Fitr")
    }
    if (hijriParts.month === "12" && hijriParts.day === "10" && !seenTitles.has("Eid-ul-Adha (Bakrid)")) {
      holidays.push({ title: "Eid-ul-Adha (Bakrid)", date: iso })
      seenTitles.add("Eid-ul-Adha (Bakrid)")
    }
    if (hijriParts.month === "1" && hijriParts.day === "10" && !seenTitles.has("Muharram (Ashura)")) {
      holidays.push({ title: "Muharram (Ashura)", date: iso })
      seenTitles.add("Muharram (Ashura)")
    }
  }

  return holidays.sort((a, b) => a.date.localeCompare(b.date))
}

export default function Notices(props) {
  const { section, edit, admin, today, title, run } = props,
    holiday = section === "holidays",
    api = notices[section]
  const [detecting, setDetecting] = useState(false)
  const name = holiday ? "holiday" : "announcement"
  const todayStr = today || new Date().toISOString().slice(0, 10)
  const open = (row) =>
    edit({
      title: (row ? "Edit " : "New ") + name,
      initial: row,
      fields: ["title", holiday ? "date:date" : "message:textarea"],
      action: row ? "Save changes" : "Publish",
      submit: (data) => {
        if (holiday && data.date && String(data.date).slice(0, 10) < todayStr) {
          throw new Error("Holiday date cannot be in the past.")
        }
        return row ? api.update(row._id, data) : api.create(data)
      },
    })

  const autoDetectHolidays = async () => {
    const todayStr = today || new Date().toISOString().slice(0, 10)
    const year = Number(todayStr.slice(0, 4))
    const existingDates = new Set(
      (props[section] || []).map((h) => String(h.date || "").slice(0, 10))
    )
    const candidates = [
      ...getPublicHolidays(year),
      ...getPublicHolidays(year + 1),
    ]
    const missing = candidates.filter(
      (h) => h.date >= todayStr && !existingDates.has(h.date)
    )
    if (missing.length === 0) return
    setDetecting(true)
    try {
      const task = async () => {
        for (const h of missing) {
          await api.create(h)
        }
      }
      if (run) {
        await run(task, `${missing.length} holiday(s) auto-detected and added`)
      } else {
        await task()
      }
    } finally {
      setDetecting(false)
    }
  }

  const visibleRows = holiday
    ? (props[section] || []).filter((row) => String(row.date || "").slice(0, 10) >= todayStr)
    : props[section] || []

  return (
    <>
      {admin && (
        <div className="page-head">
          <h1>{title || (holiday ? "Holidays" : "Announcements")}</h1>
          <div className="flex gap-2">
            {holiday && (
              <button
                type="button"
                className="btn-outline"
                disabled={detecting}
                onClick={autoDetectHolidays}
              >
                {detecting ? "Detecting..." : "Auto-Detect Holidays"}
              </button>
            )}
            <button type="button" className="primary" onClick={() => open()}>
              + Add {name}
            </button>
          </div>
        </div>
      )}
      {!visibleRows.length && <p>No {section} yet</p>}
      <div className="notice-list">
        {visibleRows.map((row) => (
          <section className="panel" key={row._id}>
            <p>
              {holiday
                ? (row.date >= today ? "Upcoming · " : "Past · ") + formatDate(row.date)
                : formatDate(row.createdAt)}
            </p>
            <h2>{row.title}</h2>
            {row.message && <div className="whitespace-pre-wrap">{row.message}</div>}
            {admin && (
              <div className="flex gap-2 mt-3">
                <button type="button" className="btn-outline" onClick={() => open(row)}>
                  Edit
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  onClick={() =>
                    edit({
                      title: "Delete " + name + "?",
                      action: "Delete",
                      submit: () => api.remove(row._id),
                    })
                  }
                >
                  Delete
                </button>
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  )
}
