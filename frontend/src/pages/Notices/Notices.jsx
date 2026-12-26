import HolidayCalendar from "./HolidayCalendar"
import { useState } from "react"
import { formatDate } from "../../components/Table/Table"

export default function Notices({ section, holidays, announcements, today, settings }) {
  const [selected, select] = useState(() => holidays.find((h) => h.date >= today)?.date || today)
  if (section === "holidays")
    return (
      <HolidayCalendar holidays={holidays} settings={settings} today={today} selected={selected} select={select} />
    )

  return (
    <div className="notice-list">
      {!announcements.length && <p>No announcements yet</p>}
      {announcements.map((row) => (
        <section className="panel" key={row._id}>
          <p>{formatDate(row.createdAt)}</p>
          <h2>{row.title}</h2>
          <div className="whitespace-pre-wrap">{row.message}</div>
        </section>
      ))}
    </div>
  )
}
