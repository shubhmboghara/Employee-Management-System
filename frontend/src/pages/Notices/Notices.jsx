import Bulletin from "./Bulletin"
import HolidayCalendar from "./HolidayCalendar"
import { useState } from "react"

export default function Notices({ section, holidays, announcements, today, settings }) {
  const [selected, select] = useState(() => holidays.find((h) => h.date >= today)?.date || today)
  if (section === "holidays")
    return (
      <HolidayCalendar holidays={holidays} settings={settings} today={today} selected={selected} select={select} />
    )

  return <Bulletin rows={announcements} />
}
