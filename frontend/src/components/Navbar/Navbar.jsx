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
  FiUser,
  FiSettings,
  FiLogOut,
} from "react-icons/fi"
import { useState, useRef, useEffect } from "react"
import { formatDateTime } from "../Table/Table"
const iconFor = (cat) => {
  if (cat === "leave") return <FiCalendar />
  if (cat === "task") return <FiCheckSquare />
  if (cat === "salary") return <FiCreditCard />
  if (cat === "announcement") return <FiRadio />
  if (cat === "holiday") return <FiSun />
  if (cat === "role") return <FiShield />
  return <FiBell />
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
          <FiMenu />
        </button>
        <strong className="sm:hidden text-base tracking-tight">EMS</strong>
        <p className="hidden sm:block">
          {user.role}　/　<strong>{title}</strong>
        </p>
      </div>
      <div className="flex gap-1 items-center">
        <button
          type="button"
          className="relative"
          onClick={() => set(menu === "alerts" ? "" : "alerts")}
          aria-label="Notifications"
          aria-expanded={menu === "alerts"}
        >
          <FiBell />
          {unreadCount > 0 && (
            <span className="notif-count" aria-label={unreadCount + " unread"}>
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
        <button
          type="button"
          aria-label="Account menu"
          aria-expanded={menu === "profile"}
          onClick={() => set(menu === "profile" ? "" : "profile")}
        >
          {user.image && !brokenAvatar ? (
            <img src={user.image} alt="" onError={() => setBrokenAvatar(true)} />
          ) : (
            <b className="avatar">{user.name[0]}</b>
          )}
          <span className="hidden sm:block text-left">
            {user.name}
            <p>{user.role}</p>
          </span>
          <FiChevronDown />
        </button>
      </div>
      {menu && (
        <section className="panel dropdown" aria-label={menu === "alerts" ? "Notifications" : "Account"}>
          {menu === "alerts" ? (
            <>
              <div className="row">
                <h2>Notifications</h2>
                {hasRealUnread && readAll && (
                  <button
                    type="button"
                    disabled={busyAll}
                    className="btn-outline"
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
              {!notifications.length && <p>All caught up</p>}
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
                    <span className="block leading-snug">
                      {!n.read && !n.synthetic && <i />}
                      {n.message}
                    </span>
                    {n.createdAt && <p className="text-xs mt-0.5">{formatDateTime(n.createdAt)}</p>}
                  </span>
                </button>
              ))}
            </>
          ) : (
            <>
              <Link className="dropdown-item" onClick={() => set("")} to="/profile">
                <FiUser /> My Profile
              </Link>
              <Link className="dropdown-item" onClick={() => set("")} to="/settings">
                <FiSettings /> Settings
              </Link>
              <button
                type="button"
                className="dropdown-item"
                onClick={() => {
                  set("")
                  logout()
                }}
              >
                <FiLogOut /> Logout
              </button>
            </>
          )}
        </section>
      )}
    </header>
  )
}
