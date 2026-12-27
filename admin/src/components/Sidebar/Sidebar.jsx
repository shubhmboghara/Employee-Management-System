import { NavLink } from "react-router-dom"
import { FiLogOut, FiX } from "react-icons/fi"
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
    EMS
    <span
      style={{
        fontSize: "0.62rem",
        fontWeight: 700,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        padding: "0.18rem 0.45rem",
        borderRadius: "999px",
        background: "var(--tint)",
        color: "var(--brand)",
        marginLeft: "0.2rem",
      }}
    >
      Admin
    </span>
  </div>
)
const sections = {
  "/attendance": "Daily work",
  "/tasks": "Daily work",
  "/leaves": "Daily work",
  "/requests": "Daily work",
  "/employees": "People",
  "/team": "People",
  "/departments": "People",
  "/designations": "People",
  "/salary": "Payroll & reports",
  "/reports": "Payroll & reports",
  "/announcements": "Company",
  "/holidays": "Company",
  "/admins": "Administration",
  "/settings": "Administration",
}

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

        {links.map(([path, name, Icon], index) => (
          <div key={path}>
            {sections[path] && sections[path] !== sections[links[index - 1]?.[0]] && (
              <div className="nav-section">{sections[path]}</div>
            )}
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
