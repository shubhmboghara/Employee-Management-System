import { NavLink } from "react-router-dom"
import { FiLogOut, FiX } from "react-icons/fi"
const sections = {
  "/": "Overview",
  "/employees": "People",
  "/attendance": "Operations",
  "/announcements": "Company",
  "/settings": "Account",
}
export const Brand = () => (
  <div className="brand">
    <span className="logo">
      <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path
          d="M4 28V15a12 12 0 0 1 24 0v13M11 28V15a5 5 0 0 1 10 0v13"
          stroke="currentColor"
          strokeWidth="4.5"
        />
        <circle cx="16" cy="24" r="3" fill="currentColor" />
      </svg>
    </span>
    Grove
  </div>
)
export default function Sidebar({ links, open, close, logout }) {
  return (
    <>
      {open && <button aria-label="Dismiss menu" className="overlay lg:hidden" onClick={close} />}
      <aside className={"no-scrollbar " + (open ? "shown" : "")}>
        <div className="row">
          <Brand />
          <button className="lg:hidden" onClick={close} aria-label="Close">
            <FiX />
          </button>
        </div>

        {links.map(([path, name, Icon]) => (
          <div key={path}>
            {sections[path] && <small>{sections[path]}</small>}
            <NavLink to={path} onClick={close}>
              <Icon />
              {name}
            </NavLink>
          </div>
        ))}
        <button onClick={logout} className="mt-auto">
          <FiLogOut />
          Logout
        </button>
      </aside>
    </>
  )
}
