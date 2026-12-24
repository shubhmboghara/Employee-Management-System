import { Link } from "react-router-dom"
import { FiMenu, FiBell, FiChevronDown } from "react-icons/fi"
import { useState, useRef, useEffect } from "react"
export default function Navbar({ title, toggle, user, notifications, read, readAll, logout }) {
  const [menu, set] = useState("")
  const headerRef = useRef()
  const unread = notifications.some((n) => !n.read)
  useEffect(() => {
    if (!menu) return
    const onClick = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) set("")
    }
    const onKey = (e) => {
      if (e.key === "Escape") set("")
    }
    document.addEventListener("mousedown", onClick)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onClick)
      document.removeEventListener("keydown", onKey)
    }
  }, [menu])
  return (
    <header className="row" ref={headerRef}>
      <div className="flex items-center gap-3">
        <button onClick={toggle} aria-label="Menu">
          <FiMenu />
        </button>
        <p className="hidden sm:block">
          {user.role}　/　<strong>{title}</strong>
        </p>
      </div>
      <div className="flex gap-1 items-center">
        <button onClick={() => set(menu === "alerts" ? "" : "alerts")} aria-label="Notifications">
          <FiBell />
          {unread && <i />}
        </button>
        <button onClick={() => set(menu === "profile" ? "" : "profile")}>
          {user.image ? <img src={user.image} alt="" /> : <b className="avatar">{user.name[0]}</b>}
          <span className="hidden sm:block text-left">
            {user.name}
            <p>{user.role}</p>
          </span>
          <FiChevronDown />
        </button>
      </div>
      {menu && (
        <section className="panel dropdown">
          {menu === "alerts" ? (
            <>
              <div className="row">
                <h2>Notifications</h2>
                {unread && readAll && (
                  <button
                    onClick={() => {
                      readAll()
                    }}
                  >
                    Mark all read
                  </button>
                )}
              </div>
              {!notifications.length && <p>All caught up</p>}
              {notifications.map((n) => (
                <button key={n._id} disabled={n.read} onClick={() => read(n._id)}>
                  {!n.read && <i />}
                  {n.message}
                </button>
              ))}
            </>
          ) : (
            <>
              <Link onClick={() => set("")} to="/profile">
                My profile
              </Link>
              <button
                onClick={() => {
                  set("")
                  logout()
                }}
              >
                Logout
              </button>
            </>
          )}
        </section>
      )}
    </header>
  )
}
