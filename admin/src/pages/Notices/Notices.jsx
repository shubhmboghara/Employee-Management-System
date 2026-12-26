import { useState } from "react"
import * as notices from "../../api/noticeApi"
import { formatDate } from "../../components/Table/Table"

const INDIAN_FESTIVALS_BY_YEAR = {
  2025: [
    { title: "Makar Sankranti / Pongal", date: "2025-01-14" },
    { title: "Maha Shivaratri", date: "2025-02-26" },
    { title: "Holi", date: "2025-03-14" },
    { title: "Eid-ul-Fitr", date: "2025-03-31" },
    { title: "Ram Navami", date: "2025-04-06" },
    { title: "Mahavir Jayanti", date: "2025-04-10" },
    { title: "Good Friday", date: "2025-04-18" },
    { title: "Buddha Purnima", date: "2025-05-12" },
    { title: "Eid-ul-Adha (Bakrid)", date: "2025-06-07" },
    { title: "Muharram", date: "2025-07-06" },
    { title: "Raksha Bandhan", date: "2025-08-09" },
    { title: "Janmashtami", date: "2025-08-16" },
    { title: "Ganesh Chaturthi", date: "2025-08-27" },
    { title: "Dussehra (Vijayadashami)", date: "2025-10-02" },
    { title: "Diwali (Deepavali)", date: "2025-10-20" },
    { title: "Guru Nanak Jayanti", date: "2025-11-05" },
  ],
  2026: [
    { title: "Makar Sankranti / Pongal", date: "2026-01-14" },
    { title: "Maha Shivaratri", date: "2026-02-15" },
    { title: "Holi", date: "2026-03-04" },
    { title: "Eid-ul-Fitr", date: "2026-03-21" },
    { title: "Ram Navami", date: "2026-03-26" },
    { title: "Mahavir Jayanti", date: "2026-03-31" },
    { title: "Good Friday", date: "2026-04-03" },
    { title: "Buddha Purnima", date: "2026-05-01" },
    { title: "Eid-ul-Adha (Bakrid)", date: "2026-05-27" },
    { title: "Muharram", date: "2026-06-26" },
    { title: "Raksha Bandhan", date: "2026-08-28" },
    { title: "Janmashtami", date: "2026-09-04" },
    { title: "Ganesh Chaturthi", date: "2026-09-14" },
    { title: "Dussehra (Vijayadashami)", date: "2026-10-20" },
    { title: "Diwali (Deepavali)", date: "2026-11-08" },
    { title: "Guru Nanak Jayanti", date: "2026-11-24" },
  ],
  2027: [
    { title: "Makar Sankranti / Pongal", date: "2027-01-14" },
    { title: "Maha Shivaratri", date: "2027-03-06" },
    { title: "Holi", date: "2027-03-22" },
    { title: "Good Friday", date: "2027-03-26" },
    { title: "Ram Navami", date: "2027-04-15" },
    { title: "Mahavir Jayanti", date: "2027-04-19" },
    { title: "Buddha Purnima", date: "2027-05-20" },
    { title: "Raksha Bandhan", date: "2027-08-17" },
    { title: "Janmashtami", date: "2027-08-25" },
    { title: "Ganesh Chaturthi", date: "2027-09-04" },
    { title: "Dussehra (Vijayadashami)", date: "2027-10-10" },
    { title: "Diwali (Deepavali)", date: "2027-10-29" },
    { title: "Guru Nanak Jayanti", date: "2027-11-14" },
  ],
}

const getPublicHolidays = (year) => {
  const fixedIndian = [
    { title: "New Year's Day", date: `${year}-01-01` },
    { title: "Republic Day", date: `${year}-01-26` },
    { title: "Dr. B.R. Ambedkar Jayanti", date: `${year}-04-14` },
    { title: "Maharashtra / Labour Day", date: `${year}-05-01` },
    { title: "Independence Day", date: `${year}-08-15` },
    { title: "Gandhi Jayanti", date: `${year}-10-02` },
    { title: "Christmas Day", date: `${year}-12-25` },
  ]
  const festivals = INDIAN_FESTIVALS_BY_YEAR[Number(year)] || []
  return [...fixedIndian, ...festivals].sort((a, b) => a.date.localeCompare(b.date))
}

export default function Notices(props) {
  const { section, edit, admin, today, title, run } = props,
    holiday = section === "holidays",
    api = notices[section]
  const [detecting, setDetecting] = useState(false)
  const name = holiday ? "holiday" : "announcement"
  const open = (row) =>
    edit({
      title: (row ? "Edit " : "New ") + name,
      initial: row,
      fields: ["title", holiday ? "date:date" : "message:textarea"],
      action: row ? "Save changes" : "Publish",
      submit: (data) => (row ? api.update(row._id, data) : api.create(data)),
    })

  const autoDetectHolidays = async () => {
    const year = (today || new Date().toISOString().slice(0, 10)).slice(0, 4)
    const existingDates = new Set(
      (props[section] || []).map((h) => String(h.date || "").slice(0, 10))
    )
    const missing = getPublicHolidays(year).filter((h) => !existingDates.has(h.date))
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
      {!props[section].length && <p>No {section} yet</p>}
      {props[section].map((row) => (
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
    </>
  )
}
