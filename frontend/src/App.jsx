import Skeleton from "./components/Skeleton/Skeleton"
import { useEffect, useState, lazy, Suspense } from "react"
import { useDispatch, useSelector } from "react-redux"
import { Routes, Route, Navigate, useLocation } from "react-router-dom"
import { motion } from "framer-motion"
import {
  FiGrid,
  FiUsers,
  FiBriefcase,
  FiAward,
  FiClock,
  FiCalendar,
  FiCreditCard,
  FiCheckSquare,
  FiRadio,
  FiSun,
  FiBarChart2,
  FiSettings,
  FiUser,
} from "react-icons/fi"
import Sidebar from "./components/Sidebar/Sidebar"
import Navbar from "./components/Navbar/Navbar"

import ProtectedRoute from "./components/ProtectedRoute/ProtectedRoute"
import Form, { Modal } from "./components/Form/Form"
import { refresh } from "./api/apiClient"
import { auth } from "./api/authApi"
import { getDashboard } from "./api/dashboardApi"
import { notifications } from "./api/notificationApi"
import { loaded } from "./features/workspaceSlice"
const Login = lazy(() => import("./components/Login/Login"))
const Dashboard = lazy(() => import("./pages/Dashboard/Dashboard"))
const Reports = lazy(() => import("./pages/Reports/Reports"))
const Settings = lazy(() => import("./pages/Settings/Settings"))
const Salary = lazy(() => import("./pages/Salary/Salary"))
const Tasks = lazy(() => import("./pages/Tasks/Tasks"))
const Profile = lazy(() => import("./pages/Profile/Profile"))
const Directory = lazy(() => import("./pages/Directory/Directory"))
const Notices = lazy(() => import("./pages/Notices/Notices"))
const Leaves = lazy(() => import("./pages/Leaves/Leaves"))
const Attendance = lazy(() => import("./pages/Attendance/Attendance"))
const Employees = lazy(() => import("./pages/Employees/Employees"))
export default function App() {
  const { pathname } = useLocation()
  const dispatch = useDispatch(),
    { data } = useSelector((s) => s.workspace),
    theme = useSelector((s) => s.theme.mode)
  const [state, set] = useState("loading"),
    [open, show] = useState(false),
    [compact, collapse] = useState(false),
    [toast, notify] = useState(""),
    [modal, edit] = useState(null)
  async function load() {
    dispatch(loaded(await getDashboard()))
    set("ready")
  }
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
  }, [theme])
  useEffect(() => {
    refresh()
      .then((user) => {
        set(user.role)
        return load()
      })
      .catch((e) => set(e.response?.status === 401 ? "login" : "error"))
  }, [])
  useEffect(() => {
    if (state !== "ready") return
    const timer = setInterval(() => load().catch(() => notify("Refresh failed")), 60000)
    return () => clearInterval(timer)
  }, [state])
  useEffect(() => {
    const t = setTimeout(() => notify(""), 3500)
    return () => clearTimeout(t)
  }, [toast])
  if (state === "login")
    return (
      <Suspense fallback={<Skeleton path="/login" />}>
        <Login />
      </Suspense>
    )
  if (["loading", "Admin", "Employee"].includes(state))
    return <Skeleton full path={pathname} admin={state !== "Employee"} />
  if (state === "error")
    return <button onClick={() => location.reload()}>Workspace unavailable · Retry</button>
  const { user } = data,
    admin = user.role === "Admin"
  const routes = [
    ["/", "Dashboard", FiGrid, Dashboard],
    ["/profile", "My Profile", FiUser, Profile],
    ["/employees", "Employees", FiUsers, Employees, true],
    ["/departments", "Departments", FiBriefcase, Directory, true],
    ["/designations", "Designations", FiAward, Directory, true],
    ["/attendance", admin ? "Attendance" : "My Attendance", FiClock, Attendance],
    ["/leaves", admin ? "Leave Management" : "My Leaves", FiCalendar, Leaves],
    ["/salary", admin ? "Salary Management" : "My Salary", FiCreditCard, Salary],
    ["/tasks", admin ? "Tasks" : "My Tasks", FiCheckSquare, Tasks],
    ["/announcements", "Announcements", FiRadio, Notices],
    ["/holidays", "Holidays", FiSun, Notices],
    ["/reports", "Reports", FiBarChart2, Reports, true],
    ["/settings", "Settings", FiSettings, Settings],
  ]
  const links = routes.filter(([path, , , , restricted]) =>
    admin ? path !== "/profile" : !restricted,
  )
  const title = routes.find((r) => r[0] === pathname)?.[1]
  const close = () => edit(null)
  async function run(operation, message = "Changes saved") {
    try {
      await operation()
      close()
      notify(message)
      await load()
    } catch (e) {
      notify(e.message)
      throw e
    }
  }
  const logout = () =>
    edit({
      title: "Sign out of Grove?",
      action: "Sign out",
      submit: async () => {
        await auth("logout")
        location.replace("/login")
      },
    })
  const props = { ...data, admin, edit, run, notify }
  return (
    <div className={compact ? "compact" : ""}>
      <Sidebar {...{ links, open, logout }} close={() => show(false)} />
      <div className="workspace">
        <Navbar
          {...{ title, user, logout }}
          notifications={data.notifications}
          read={(id) => run(() => notifications.update(id, {})).catch(() => {})}
          toggle={() => (innerWidth >= 1024 ? collapse(!compact) : show(!open))}
        />
        <motion.main
          key={pathname}
          initial={{ opacity: 0, y: 7 }}
          animate={{ opacity: 1, y: 0 }}
          className="content"
        >
          {pathname !== "/" && <h1>{title}</h1>}
          <Suspense fallback={<Skeleton path={pathname} admin={admin} />}>
            <Routes>
              {routes.map(([path, name, Icon, Page, restricted]) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <ProtectedRoute allowed={!restricted || admin}>
                      <Page {...props} section={path.slice(1)} />
                    </ProtectedRoute>
                  }
                />
              ))}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </motion.main>
      </div>
      {modal && (
        <Modal title={modal.title} close={close}>
          {modal.content || (
            <Form {...modal} submit={(values) => run(() => modal.submit(values), modal.message)} />
          )}
        </Modal>
      )}
      {toast && <div role="status">{toast}</div>}
    </div>
  )
}
