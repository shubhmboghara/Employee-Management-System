import { Link } from "react-router-dom"
import { FiMenu, FiSun, FiMoon, FiBell, FiChevronDown } from "react-icons/fi"
import { useDispatch, useSelector } from "react-redux"
import { toggleTheme } from "../../features/themeSlice"
import { useState } from "react"
export default function Navbar({ title, toggle, user, notifications, read, logout }) {
  const dispatch = useDispatch(),
    dark = useSelector((s) => s.theme.mode === "dark")
  const [menu, set] = useState("")
  return (
    <header className="row">
      <div className="flex items-center gap-3">
        <button onClick={toggle} aria-label="Menu">
          <FiMenu />
        </button>
        <p className="hidden sm:block">
          Admin Console　/　<strong>{title}</strong>
        </p>
      </div>
      <div className="flex gap-1 items-center">
        <button onClick={() => dispatch(toggleTheme())} aria-label="Switch theme">
          {dark ? <FiSun /> : <FiMoon />}
        </button>
        <button onClick={() => set(menu === "alerts" ? "" : "alerts")} aria-label="Notifications">
          <FiBell />
          {notifications.some((n) => !n.read) && <i />}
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
        <section className="panel dropdown" onKeyDown={(e) => e.key === "Escape" && set("")}>
          {menu === "alerts" ? (
            <>
              <h2>Notifications</h2>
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
              <Link onClick={() => set("")} to="/settings">
                Settings
              </Link>
              <button onClick={logout}>Logout</button>
            </>
          )}
        </section>
      )}
    </header>
  )
}
