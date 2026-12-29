import { Link, useNavigate } from "react-router-dom"
import {
  FiMenu,
  FiBell,
  FiChevronDown,
  FiCalendar,
  FiCheckSquare,
  FiRadio,
  FiCreditCard,
  FiShield,
  FiSun,
  FiSettings,
  FiLogOut,
} from "react-icons/fi"
import { useState, useRef, useEffect } from "react"
import { formatDateTime } from "../Table/Table"
const iconFor = (cat) => {
  if (cat === "leave") return <FiCalendar aria-hidden="true" />
  if (cat === "task") return <FiCheckSquare aria-hidden="true" />
  if (cat === "salary") return <FiCreditCard aria-hidden="true" />
  if (cat === "announcement") return <FiRadio aria-hidden="true" />
  if (cat === "holiday") return <FiSun aria-hidden="true" />
  if (cat === "role") return <FiShield aria-hidden="true" />
  return <FiBell aria-hidden="true" />
}
export default function Navbar({ title, menuOpen, compact, toggle, user, notifications, read, readAll, logout }) {
  const [menu, set] = useState("")
  const [mobile, setMobile] = useState(window.innerWidth < 1024)
  useEffect(() => {
    const media = window.matchMedia("(max-width: 1023px)")
    const resize = () => setMobile(media.matches)
    media.addEventListener("change", resize)
    return () => media.removeEventListener("change", resize)
  }, [])
  const [busyAll, setBusyAll] = useState(false)
  const [brokenAvatar, setBrokenAvatar] = useState(false)
  const headerRef = useRef()
  const navigate = useNavigate()
  const unreadCount = notifications.filter((n) => !n.read && !n.synthetic).length
  const hasRealUnread = unreadCount > 0
  useEffect(() => {
    if (!menu) return
    const onClick = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) set("")
    }
    const onKey = (e) => {
      if (e.key === "Escape") {
        headerRef.current?.querySelector('[aria-expanded="true"]:not(#navigation-toggle)')?.focus()
        set("")
      }
    }
    document.addEventListener("mousedown", onClick)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onClick)
      document.removeEventListener("keydown", onKey)
    }
  }, [menu])
  return (
    <header className="row" ref={headerRef} onBlur={event => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) set("")
    }}>
      <div className="flex items-center gap-3">
        <button type="button" id="navigation-toggle" aria-controls="navigation"
          aria-expanded={mobile ? menuOpen : !compact}
          onClick={() => { set(""); toggle() }} aria-label="Menu">
          <FiMenu aria-hidden="true" />
        </button>
        <strong className="sm:hidden text-base tracking-tight">EMS</strong>
        <p className="hidden sm:block">
          Admin Console
          <span aria-hidden="true" className="mx-2 opacity-60">/</span>
          <strong>{title}</strong>
        </p>
      </div>
      <div className="flex gap-1 items-center">
        <button
          type="button"
          className="relative min-w-[36px] px-2"
          onClick={() => set(menu === "alerts" ? "" : "alerts")}
          aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"}
          aria-expanded={menu === "alerts"}
        >
          <FiBell aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="notif-count" aria-hidden="true">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
        <button
          type="button"
          aria-label={`Account menu, ${user.name}`}
          aria-expanded={menu === "profile"}
          onClick={() => set(menu === "profile" ? "" : "profile")}
        >
          {user.image && !brokenAvatar ? (
            <img src={user.image} alt="" onError={() => setBrokenAvatar(true)} />
          ) : (
            <b className="avatar" aria-hidden="true">{user.name[0]}</b>
          )}
          <span className="hidden sm:block text-left">
            {user.name}
            <p>{user.isSuperAdmin ? "Super Admin" : user.role}</p>
          </span>
          <FiChevronDown aria-hidden="true" />
        </button>
      </div>
      {menu && (
        <section
          className={"panel dropdown " + (menu === "alerts" ? "dropdown-alerts" : "")}
          aria-label={menu === "alerts" ? "Notifications" : "Account"}
        >
          {menu === "alerts" ? (
            <>
              <div className="dropdown-head">
                <h2>Notifications</h2>
                {hasRealUnread && readAll && (
                  <button
                    type="button"
                    disabled={busyAll}
                    className="btn-ghost"
                    onClick={async () => {
                      setBusyAll(true)
                      try {
                        await readAll()
                      } finally {
                        setBusyAll(false)
                      }
                    }}
                  >
                    Mark all read
                  </button>
                )}
              </div>
              {!notifications.length && (
                <p className="py-6 text-center text-xs">All caught up</p>
              )}
              {notifications.map((n) => (
                <button
                  type="button"
                  key={n._id}
                  className="dropdown-item"
                  disabled={!n.synthetic && n.read}
                  onClick={() => {
                    if (n.synthetic) {
                      set("")
                      if (n.link) navigate(n.link)
                    } else {
                      read(n._id)
                    }
                  }}
                >
                  <span className="dropdown-icon">{iconFor(n.category)}</span>
                  <span className="grow text-left">
                    <span className="block leading-snug text-[13px]">
                      {!n.read && !n.synthetic && (
                        <>
                          <i aria-hidden="true" />
                          <span className="sr-only">Unread: </span>
                        </>
                      )}
                      {n.message}
                    </span>
                    {n.createdAt && (
                      <p className="text-[11px] mt-0.5">{formatDateTime(n.createdAt)}</p>
                    )}
                  </span>
                </button>
              ))}
            </>
          ) : (
            <>
              <div className="dropdown-account">
                <strong>{user.name}</strong>
                <p>{user.email || (user.isSuperAdmin ? "Super Admin" : user.role)}</p>
                {user.email && (
                  <p className="mt-0.5 text-[11px] font-medium">
                    {user.isSuperAdmin ? "Super Admin" : user.role}
                  </p>
                )}
              </div>
              <Link className="dropdown-item" onClick={() => set("")} to="/settings">
                <FiSettings aria-hidden="true" /> Settings
              </Link>
              <button
                type="button"
                className="dropdown-item dropdown-danger"
                onClick={() => {
                  set("")
                  logout()
                }}
              >
                <FiLogOut aria-hidden="true" /> Logout
              </button>
            </>
          )}
        </section>
      )}
    </header>
  )
}
