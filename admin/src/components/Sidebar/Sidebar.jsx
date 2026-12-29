import { useEffect, useRef, useState } from "react"
import { NavLink, useLocation } from "react-router-dom"
import { FiChevronDown, FiLogOut, FiX } from "react-icons/fi"
export const Brand = () => (
  <div className="brand">
    <span className="logo">
      <svg width="18" height="18" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path
          d="M4 28V15a12 12 0 0 1 24 0v13M11 28V15a5 5 0 0 1 10 0v13"
          stroke="currentColor"
          strokeWidth="4.5"
        />
        <circle cx="16" cy="24" r="3" fill="currentColor" />
      </svg>
    </span>
    EMS
    <span className="brand-badge">Admin</span>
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
  const { pathname } = useLocation()
  const [expanded, setExpanded] = useState({ "Daily work": true, People: true })
  const groups = new Map()
  for (const link of links) {
    const section = sections[link[0]]
    if (!groups.has(section)) groups.set(section, [])
    groups.get(section).push(link)
  }
  useEffect(() => {
    const section = sections[pathname]
    if (section) setExpanded(previous => ({ ...previous, [section]: true }))
  }, [pathname])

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
    const controls = drawer.current.querySelectorAll("button:not([disabled]), a[href]")
    if (!controls.length) return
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
      {open && <button type="button" tabIndex={-1} aria-label="Dismiss menu" className="overlay lg:hidden" onClick={close} />}
      <aside ref={drawer} id="navigation" aria-label="Main navigation"
        role={open ? "dialog" : "navigation"} aria-modal={open || undefined}
        onKeyDown={handleKey} className={open ? "shown" : ""}>
        <div className="row">
          <Brand />
          <button type="button" className="lg:hidden" onClick={close} aria-label="Close menu">
            <FiX aria-hidden="true" />
          </button>
        </div>

        <div className="sidebar-menu">
          {Array.from(groups, ([section, items]) => (
            <div key={section || "dashboard"}>
              {section && (
                <button
                  type="button"
                  className="nav-section"
                  aria-expanded={!!expanded[section]}
                  onClick={() => setExpanded(previous => ({ ...previous, [section]: !previous[section] }))}
                >
                  {section}
                  <FiChevronDown aria-hidden="true" />
                </button>
              )}
              <div hidden={!!section && !expanded[section]}>
                {items.map(([path, name, Icon]) => (
                  <NavLink key={path} to={path} onClick={close}>
                    <Icon aria-hidden="true" />
                    {name}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => { close(); logout() }}>
          <FiLogOut aria-hidden="true" />
          Logout
        </button>
      </aside>
    </>
  )
}
