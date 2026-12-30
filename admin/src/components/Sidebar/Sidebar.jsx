import { useEffect, useRef, useState } from "react"
import { NavLink, useLocation } from "react-router-dom"
import { FiLogOut, FiX, FiChevronDown, FiCalendar, FiUsers, FiPieChart, FiBriefcase, FiSettings } from "react-icons/fi"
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

const groupIcons = {
  "Daily work": FiCalendar,
  People: FiUsers,
  "Payroll & reports": FiPieChart,
  Company: FiBriefcase,
  Administration: FiSettings,
}

function Menu({ links, close }) {
  const { pathname } = useLocation()
  const active = sections[pathname]
  const [expanded, setExpanded] = useState(active)
  useEffect(() => setExpanded(sections[pathname]), [pathname])

  const groups = new Map()
  for (const link of links) {
    const name = sections[link[0]] || link[0]
    if (!groups.has(name)) groups.set(name, [])
    groups.get(name).push(link)
  }

  const renderLink = ([path, name, Icon]) => (
    <NavLink key={path} to={path} onClick={close}>
      <Icon aria-hidden="true" />
      {name}
    </NavLink>
  )

  return (
    <div className="sidebar-menu">
      {[...groups].map(([name, items]) => {
        if (items.length === 1) return renderLink(items[0])
        const Icon = groupIcons[name]
        const shown = expanded === name
        const id = "menu-" + items[0][0].slice(1)
        return (
          <div key={name}>
            <button type="button" className="menu-toggle" aria-expanded={shown}
              aria-controls={id} data-current={active === name}
              onClick={() => setExpanded(shown ? null : name)}>
              <Icon aria-hidden="true" />
              {name}
              <FiChevronDown aria-hidden="true" />
            </button>
            <div id={id} className="menu-children" hidden={!shown}>
              {items.map(renderLink)}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function Sidebar({ links, open, close, logout }) {
  const drawer = useRef(null)
  useEffect(() => {
    if (!open) return
    const menu = document.getElementById("navigation-toggle")
    const frame = requestAnimationFrame(() => drawer.current?.querySelector("button")?.focus())
    return () => {
      cancelAnimationFrame(frame)
      menu?.focus({ preventScroll: true })
    }
  }, [open])

  function handleKey(event) {
    if (!open) return
    if (event.key === "Escape") close()
    if (event.key !== "Tab") return
    const controls = drawer.current.querySelectorAll("button, a:not([hidden] a)")
    const first = controls[0]
    const last = controls[controls.length - 1]
    if (event.shiftKey ? event.target === first : event.target === last) {
      event.preventDefault()
      const next = event.shiftKey ? last : first
      next.focus()
    }
  }
  return (
    <>
      {open && <button tabIndex={-1} aria-label="Dismiss menu" className="overlay lg:hidden" onClick={close} />}
      <aside ref={drawer} id="navigation" aria-label="Main navigation"
        role={open ? "dialog" : "navigation"} aria-modal={open || undefined}
        onKeyDown={handleKey} className={open ? "shown" : ""}>
        <div className="row">
          <Brand />
          <button className="lg:hidden" onClick={close} aria-label="Close">
            <FiX />
          </button>
        </div>

        <Menu links={links} close={close} />
        <button onClick={() => { close(); logout() }}>
          <FiLogOut />
          Logout
        </button>
      </aside>
    </>
  )
}
