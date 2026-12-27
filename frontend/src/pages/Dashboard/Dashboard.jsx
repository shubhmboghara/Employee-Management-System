import Photo from "../../components/ProfileSheet/Photo"
import Workday from "./Workday"
import { useState, useEffect } from "react"
import { Link } from "react-router-dom"
import { FiPlus, FiCalendar, FiArrowUpRight, FiDownload, FiRadio, FiCreditCard, FiUser } from "react-icons/fi"
import { attendanceRows, time, hours } from "../../utils/attendance"
import { inr, badge, formatDate, formatMonth } from "../../components/Table/Table"
import { applyLeave } from "../Leaves/Leaves"
import { downloadSlip } from "../../api/salaryApi"
import "./Dashboard.css"

function Clock() {
  const [date, set] = useState(new Date())
  useEffect(() => {
    const timer = setInterval(() => set(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])
  return (
    <div>
      {date.toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })}{" "}
      IST
    </div>
  )
}
export function Updates({ title, icon: Icon, to, children }) {
  return (
    <section className="panel desk-updates">
      <h2><Link to={to}><Icon />{title}<FiArrowUpRight /></Link></h2>
      {children}
    </section>
  )
}

export default function Dashboard(props) {
  const { user, today, edit, holidays, announcements, salary, notify } = props
  const [downloading, setDownloading] = useState(false)
  const slips = [...salary].sort((a, b) => b.month.localeCompare(a.month))
  const upcoming = holidays.filter(h => h.date >= today).sort((a, b) => a.date.localeCompare(b.date))
  async function download() {
    setDownloading(true)
    try {
      await downloadSlip(slips[0], notify)
    } finally {
      setDownloading(false)
    }
  }
  const month = attendanceRows(props, today.slice(0, 7) + "-01", today)
  const openAttendanceStatus = ({ name }) => {
    const rows = month.filter((r) => r.status === name)
    edit({
      title: name + " · " + formatMonth(today.slice(0, 7)),
      content: (
        <>
          <div className="detail-summary">
            <div className="detail-stat">
              <span>Status</span>
              <strong>{name}</strong>
            </div>
            <div className="detail-stat">
              <span>Days</span>
              <strong>{rows.length}</strong>
            </div>
          </div>
          <div className="detail-list">
            {!rows.length && <p>No {name.toLowerCase()} records this month.</p>}
            {rows.map((r, i) => (
              <div className="detail-row" key={r._id || r.date + i}>
                <div>
                  <strong>{formatDate(r.date)}</strong>
                  <p>
                    {r.checkIn
                      ? time(r.checkIn) + " – " + (r.checkOut ? time(r.checkOut) : "Open")
                      : "No check-in recorded"}
                  </p>
                </div>
                <div className="detail-row-meta">
                  {badge(r.status)}
                  {r.checkIn && <p>{hours(r) === "Missing checkout" ? "Missing checkout" : hours(r) + " hrs"}</p>}
                </div>
              </div>
            ))}
          </div>
          <div className="detail-footer">
            <p>{rows.length} day(s) shown</p>
            <Link to="/attendance" className="btn-outline" onClick={() => edit(null)}>
              Open attendance <FiArrowUpRight />
            </Link>
          </div>
        </>
      ),
    })
  }
  return (
    <div className="employee-desk">
      <div className="desk-welcome">
        <div>
          <h1>Welcome back, {user.name.split(" ")[0]}</h1>
          <Clock />
        </div>
        <button className="primary" onClick={() => applyLeave(props)}><FiPlus />Apply leave</button>
      </div>
      {!user.image && (
        <section className="desk-reminder">
          <FiUser aria-hidden="true" />
          <p>Add a profile photo to unlock your employee ID card.</p>
          <Photo user={user} edit={edit} run={props.run} />
        </section>
      )}
      <Workday {...props} month={month} onSelect={openAttendanceStatus} />
      <div className="desk-feed">
        <Updates title="Recent salary" icon={FiCreditCard} to="/salary">
          {slips.slice(0, 3).map(r => (
            <div key={r._id} className="desk-line">
              <div><strong>{inr(r.net)}</strong><p>{formatMonth(r.month)}</p></div>
              {badge(r.status)}
            </div>
          ))}
          {slips.length ? (
            <button className="btn-outline w-full mt-3" disabled={downloading} onClick={download}>
              <FiDownload />{downloading ? "Saving…" : "Download latest slip"}
            </button>
          ) : <p>No salary slips yet.</p>}
        </Updates>
        <Updates title="Upcoming holidays" icon={FiCalendar} to="/holidays">
          {upcoming.slice(0, 4).map(h => (
            <Link className="desk-line holiday-preview" key={h._id} to="/holidays">
              <time dateTime={h.date}>{formatDate(h.date).slice(0, 6)}</time>
              <strong>{h.title}</strong>
            </Link>
          ))}
          {!upcoming.length && <p>No upcoming holidays scheduled.</p>}
        </Updates>
        <Updates title="Announcements" icon={FiRadio} to="/announcements">
          {announcements.slice(0, 3).map(r => (
            <Link className="desk-line" key={r._id} to="/announcements">
              <div><p>{formatDate(r.createdAt)}</p><strong>{r.title}</strong>
                <p className="line-clamp-2">{r.message}</p>
              </div>
            </Link>
          ))}
          {!announcements.length && <p>No announcements yet.</p>}
        </Updates>
      </div>
    </div>
  )
}
