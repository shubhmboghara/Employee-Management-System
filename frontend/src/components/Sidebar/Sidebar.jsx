import { NavLink } from "react-router-dom"
import { FiLogOut, FiX, FiLayers } from "react-icons/fi"
export const Brand = () => (
  <div className="flex items-center gap-2 text-2xl font-bold tracking-tight">
    <span className="logo">
      <FiLayers />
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
        <small>Workspace</small>
        {links.map(([path, name, Icon]) => (
          <NavLink key={path} to={path} onClick={close}>
            <Icon />
            {name}
          </NavLink>
        ))}
        <button onClick={logout} className="mt-auto">
          <FiLogOut />
          Logout
        </button>
      </aside>
    </>
  )
}
