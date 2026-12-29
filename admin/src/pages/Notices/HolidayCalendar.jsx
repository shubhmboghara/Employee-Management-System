import { FiChevronLeft, FiChevronRight, FiCalendar } from "react-icons/fi"
import "./HolidayCalendar.css"

const iso = (date) => date.toISOString().slice(0, 10)
const display = (date, options) =>
  new Date(date).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" })
const fullDate = (date) => display(date, { dateStyle: "full" })

export default function HolidayCalendar({ holidays, today, settings, selected, select, open, remove }) {
  const month = selected.slice(0, 7)
  const first = new Date(month + "-01")
  const monthDate = (offset, day = 1) =>
    new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + offset, day))
  const days = monthDate(1, 0).getUTCDate()
  const start = first.getUTCDay()
  const byDate = new Map(holidays.map((row) => [row.date, row]))
  const current = byDate.get(selected)
  const upcoming = holidays.filter((row) => row.date >= today)
  const off = (day) => (settings?.weeklyOff || "0").split(",").includes(String(new Date(day).getUTCDay()))
  const move = (offset) => {
    const next = iso(monthDate(offset))
    select(holidays.find((row) => row.date.startsWith(next.slice(0, 7)))?.date || next)
  }

  return (
    <div className="holiday-layout">
      <section className="panel month-panel" aria-label="Holiday calendar">
        <div className="month-controls">
          <h2 aria-live="polite">{display(first, { month: "long", year: "numeric" })}</h2>
          <button type="button" className="btn-outline" onClick={() => select(today)}>Today</button>
          <button type="button" aria-label="Previous month" onClick={() => move(-1)}><FiChevronLeft aria-hidden="true" /></button>
          <button type="button" aria-label="Next month" onClick={() => move(1)}><FiChevronRight aria-hidden="true" /></button>
        </div>
        <div className="month-grid">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <b key={day}>{day}</b>)}
          {Array.from({ length: Math.ceil((days + start) / 7) * 7 }, (_, index) => {
            const number = index - start + 1
            const date = iso(monthDate(0, number))
            if (number < 1 || number > days) return <span key={date} />
            const holiday = byDate.get(date)
            const status = holiday?.title || (off(date) ? "Weekly off" : "Working day")
            return (
              <button
                type="button"
                key={date}
                className={holiday ? "holiday-date" : off(date) ? "weekly-off" : ""}
                aria-label={fullDate(date) + " · " + status}
                aria-pressed={selected === date}
                aria-current={date === today ? "date" : undefined}
                title={status}
                onClick={() => select(date)}
              >
                <span>{number}</span>
                {holiday && <small>{holiday.title}</small>}
              </button>
            )
          })}
        </div>
        <div className="month-key">
          <span>Company holiday</span><span>Weekly off</span><span>Today</span>
        </div>
      </section>
      <div className="holiday-side">
        <section className="panel">
          <p className="date-caption"><FiCalendar aria-hidden="true" /> {fullDate(selected)}</p>
          <h2 aria-live="polite">{current?.title || (off(selected) ? "Weekly off" : "Working day")}</h2>
          {current && <p>Company holiday{off(selected) ? " · Weekly off" : ""}</p>}
          {open && selected >= today && (
            <div className="flex flex-wrap gap-2 mt-4">
              <button type="button" className="btn-outline" onClick={() => open(current, selected)}>
                {current ? "Edit holiday" : "+ Add for this date"}
              </button>
              {current && <button type="button" className="btn-danger" onClick={() => remove(current)}>Delete</button>}
            </div>
          )}
        </section>
        <section className="panel">
          <h2>Upcoming holidays</h2>
          {!upcoming.length && <p className="mt-3">No upcoming holidays scheduled.</p>}
          <div className="holiday-agenda">
            {upcoming.map((row) => (
              <button type="button" key={row._id} aria-pressed={row.date === selected}
                onClick={() => select(row.date)}>
                <span className="date-tile">
                  {display(row.date, { month: "short" })}
                  <strong>{row.date.slice(-2)}</strong>
                </span>
                <span>{row.title}<small>{display(row.date, { weekday: "long" })} · {row.date.slice(0, 4)}</small></span>
                <FiChevronRight aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
