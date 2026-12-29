import Workflow from "./components/Workflow/Workflow"
import Skeleton from "./components/Skeleton/Skeleton"
import { useEffect, useState, useRef, lazy, Suspense } from "react"
import { useDispatch, useSelector } from "react-redux"
import { Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import {
  FiGrid,
  FiInbox,
  FiLayers,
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
  FiShield,
  FiX,
} from "react-icons/fi"
import Sidebar from "./components/Sidebar/Sidebar"
import Navbar from "./components/Navbar/Navbar"

import Form, { Modal } from "./components/Form/Form"
import { refresh } from "./api/apiClient"
import { auth } from "./api/authApi"
import { getDashboard } from "./api/dashboardApi"
import { notifications, markAllRead } from "./api/notificationApi"
import { loaded } from "./features/workspaceSlice"
import { can } from "./utils/rbac"
import Login from "./components/Login/Login"

const importDashboard = () => import("./pages/Dashboard/Dashboard")
const Dashboard = lazy(importDashboard)
const Reports = lazy(() => import("./pages/Reports/Reports"))
const Settings = lazy(() => import("./pages/Settings/Settings"))
const Salary = lazy(() => import("./pages/Salary/Salary"))
const Team = lazy(() => import("./pages/Workplace/Team"))
const Requests = lazy(() => import("./pages/Workplace/Requests"))
const Tasks = lazy(() => import("./pages/Tasks/Tasks"))
const Directory = lazy(() => import("./pages/Directory/Directory"))
const Notices = lazy(() => import("./pages/Notices/Notices"))
const Leaves = lazy(() => import("./pages/Leaves/Leaves"))
const Attendance = lazy(() => import("./pages/Attendance/Attendance"))
const Employees = lazy(() => import("./pages/Employees/Employees"))
const Admins = lazy(() => import("./pages/Admins/Admins"))
export default function App() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const dispatch = useDispatch(),
    { data } = useSelector((s) => s.workspace)
  const [state, set] = useState("checking"),
    [open, show] = useState(false),
    [compact, collapse] = useState(false),
    [toast, setToast] = useState({ id: 0, text: "" }),
    [modal, setModal] = useState(null)
  const loadSeq = useRef(0)
  const modalSeq = useRef(0)
  const lastAccess = useRef(null)
  const mainRef = useRef(null)
  const prevPath = useRef(pathname)
  const notify = (text) => setToast((prev) => ({ id: prev.id + 1, text: String(text || "") }))
  const edit = (next) => setModal(next ? { ...next, _key: ++modalSeq.current } : null)
  async function load(preloadDashboard = false) {
    const seq = ++loadSeq.current
    const [payload] = await Promise.all([
      getDashboard(),
      preloadDashboard === true && importDashboard(),
    ])
    if (seq !== loadSeq.current) return
    // An open dialog can still contain records from the previous permissions.
    const access = JSON.stringify([payload.user.isSuperAdmin, payload.user.permissions])
    if (lastAccess.current !== null && lastAccess.current !== access) setModal(null)
    lastAccess.current = access
    dispatch(loaded(payload))
    set("ready")
  }
  function handleSessionError(error) {
    set([401, 403].includes(error.status ?? error.response?.status) ? "login" : "error")
  }
  async function openWorkspace(user, path = pathname) {
    if (user.role !== "Admin") return set("login")
    set("loading")
    await load(["/", "/login", "/activate"].includes(path))
  }
  function signedIn(user) {
    navigate("/", { replace: true })
    return openWorkspace(user, "/").catch(handleSessionError)
  }
  useEffect(() => {
    refresh().then(openWorkspace).catch(handleSessionError)
  }, [])
  useEffect(() => {
    if (state !== "ready") return
    const timer = setInterval(() => {
      if (!document.hidden) load().catch(() => notify("Refresh failed"))
    }, ["/requests", "/team", "/tasks", "/"].includes(pathname) ? 20000 : 60000)
    let refreshTimer
    const onVisible = () => {
      clearTimeout(refreshTimer)
      if (!document.hidden) refreshTimer = setTimeout(() => load().catch(() => {}), 100)
    }
    const onResize = () => {
      if (innerWidth >= 1024) show(false)
    }
    window.addEventListener("focus", onVisible)
    document.addEventListener("visibilitychange", onVisible)
    window.addEventListener("resize", onResize)
    return () => {
      clearInterval(timer)
      clearTimeout(refreshTimer)
      window.removeEventListener("focus", onVisible)
      document.removeEventListener("visibilitychange", onVisible)
      window.removeEventListener("resize", onResize)
    }
  }, [state, pathname])
  useEffect(() => {
    if (state !== "ready") return
    if (prevPath.current !== pathname) {
      prevPath.current = pathname
      if (!open && !modal) mainRef.current?.focus({ preventScroll: true })
    }
  }, [state, pathname, open, modal])
  useEffect(() => {
    if (!toast.text) return
    const duration = toast.text.length > 50 ? 5500 : 3500
    const t = setTimeout(
      () => setToast((prev) => (prev.id === toast.id ? { id: prev.id, text: "" } : prev)),
      duration,
    )
    return () => clearTimeout(t)
  }, [toast.id, toast.text])
  if (state === "checking")
    return <div className="session-progress" role="progressbar" aria-label="Checking session" />
  if (state === "login") return <Login onSignedIn={signedIn} />
  if (state === "loading") return <Skeleton full path={pathname} admin={true} />
  if (state === "error")
    return (
      <main className="signin">
        <button type="button" className="primary" onClick={() => location.reload()}>
          Admin console unavailable · Retry
        </button>
      </main>
    )
  const { user } = data
  const routes = [
    ["/", "Dashboard", FiGrid, Dashboard],
    ["/attendance", "Attendance", FiClock, Attendance, "attendance"],
    ["/tasks", "Tasks", FiCheckSquare, Tasks, "tasks"],
    ["/leaves", "Leave Management", FiCalendar, Leaves, "leaves"],
    ["/requests", "Request centre", FiInbox, Requests, "employees"],
    ["/employees", "Employees", FiUsers, Employees, "employees"],
    ["/team", "Teams & assets", FiLayers, Team, "employees"],
    ["/departments", "Departments", FiBriefcase, Directory, "directory"],
    ["/designations", "Designations", FiAward, Directory, "directory"],
    ["/salary", "Salary Management", FiCreditCard, Salary, "salary"],
    ["/reports", "Reports", FiBarChart2, Reports, "reports"],
    ["/announcements", "Announcements", FiRadio, Notices, "notices"],
    ["/holidays", "Holidays", FiSun, Notices, "notices"],
    ...(user.isSuperAdmin ? [["/admins", "Admins", FiShield, Admins]] : []),
    ["/settings", "Settings", FiSettings, Settings],
  ].filter((r) => can(user, r[4]))
  const links = routes
  const title = routes.find((r) => r[0] === pathname)?.[1]
  const close = () => edit(null)
  async function run(operation, message = "Changes saved", reload = true) {
    try {
      const result = await operation()
      close()
      notify(result?.warning || message)
      if (reload) await load()
    } catch (e) {
      notify(e.message)
      throw e
    }
  }
  const logout = () =>
    edit({
      title: "Sign out of Admin Console?",
      action: "Sign out",
      reload: false,
      submit: async () => {
        await auth("logout")
        location.replace("/login")
      },
    })
  const props = { ...data, admin: true, edit, run, notify }
  return (
    <div className={compact ? "compact" : ""}>
      {!open && <a href="#workspace-content" className="skip-content">Skip to content</a>}
      <Sidebar {...{ links, open, logout }} close={() => show(false)} />
      <div className="workspace" inert={open}>
        <Navbar
          menuOpen={open}
          compact={compact}
          {...{ title, user, logout }}
          notifications={data.notifications}
          read={(id) =>
            notifications
              .update(id, {})
              .then(load)
              .catch((e) => notify(e.message))
          }
          readAll={() =>
            markAllRead()
              .then(load)
              .catch((e) => notify(e.message))
          }
          toggle={() => (innerWidth >= 1024 ? collapse(!compact) : show(!open))}
        />
        <motion.main
          ref={mainRef}
          id="workspace-content"
          tabIndex={-1}
          key={pathname}
          initial={{ opacity: 0, y: 7 }}
          animate={{ opacity: 1, y: 0 }}
          className="content"
        >
          {![
            "/",
            "/employees",
            "/departments",
            "/designations",
            "/salary",
            "/tasks",
            "/announcements",
            "/holidays",
          ].includes(pathname) && <h1>{title}</h1>}
          <Suspense fallback={<Skeleton path={pathname} admin />}>
            <Routes>
              {routes.map(([path, name, Icon, Page]) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <>
                      {!["/employees", "/salary", "/attendance", "/leaves", "/settings"].includes(path) && (
                        <Workflow key={path} {...props} section={path.slice(1)} />
                      )}
                      <Page {...props} title={name} section={path.slice(1)} />
                      {["/attendance", "/leaves", "/settings"].includes(path) && (
                        <Workflow {...props} section={path.slice(1)} />
                      )}
                    </>
                  }
                />
              ))}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </motion.main>
      </div>
      {modal && (
        <Modal key={modal._key} title={modal.title} className={modal.className} close={close}>
          {modal.content || (
            <Form
              key={modal._key}
              {...modal}
              onCancel={close}
              submit={(values) => run(() => modal.submit(values), modal.message, modal.reload)}
            />
          )}
        </Modal>
      )}
      {toast.text && (
        <div className="toast" role="status" aria-live="polite">
          <span>{toast.text}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast((prev) => ({ id: prev.id, text: "" }))}
          >
            <FiX aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
