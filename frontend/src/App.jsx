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
  FiClock,
  FiCalendar,
  FiCreditCard,
  FiCheckSquare,
  FiRadio,
  FiSun,
  FiSettings,
  FiUser,
} from "react-icons/fi"
import Sidebar from "./components/Sidebar/Sidebar"
import Navbar from "./components/Navbar/Navbar"

import Form, { Modal } from "./components/Form/Form"
import { refresh } from "./api/apiClient"
import { auth } from "./api/authApi"
import { getDashboard } from "./api/dashboardApi"
import { notifications, markAllRead } from "./api/notificationApi"
import { loaded } from "./features/workspaceSlice"
import Login from "./components/Login/Login"

const importDashboard = () => import("./pages/Dashboard/Dashboard")
const Dashboard = lazy(importDashboard)
const Settings = lazy(() => import("./pages/Settings/Settings"))
const Salary = lazy(() => import("./pages/Salary/Salary"))
const Team = lazy(() => import("./pages/Workplace/Team"))
const Requests = lazy(() => import("./pages/Workplace/Requests"))
const Tasks = lazy(() => import("./pages/Tasks/Tasks"))
const Profile = lazy(() => import("./pages/Profile/Profile"))
const Notices = lazy(() => import("./pages/Notices/Notices"))
const Leaves = lazy(() => import("./pages/Leaves/Leaves"))
const Attendance = lazy(() => import("./pages/Attendance/Attendance"))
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
  const notify = (text) => setToast((prev) => ({ id: prev.id + 1, text: String(text || "") }))
  const edit = (next) => setModal(next ? { ...next, _key: ++modalSeq.current } : null)
  async function load(preloadDashboard = false) {
    const seq = ++loadSeq.current
    const [payload] = await Promise.all([
      getDashboard(),
      preloadDashboard === true && importDashboard(),
    ])
    if (seq !== loadSeq.current) return
    dispatch(loaded(payload))
    set("ready")
  }
  function handleSessionError(error) {
    set([401, 403].includes(error.status ?? error.response?.status) ? "login" : "error")
  }
  async function openWorkspace(user, path = pathname) {
    const allowed =
      user.role === "Employee" ||
      (user.role === "Admin" && !user.isSuperAdmin && Boolean(user.employeeId))
    if (!allowed) return set("login")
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
    if (!toast.text) return
    const t = setTimeout(
      () => setToast((prev) => (prev.id === toast.id ? { id: prev.id, text: "" } : prev)),
      3500,
    )
    return () => clearTimeout(t)
  }, [toast.id, toast.text])
  if (state === "checking")
    return <div className="session-progress" role="progressbar" aria-label="Checking session" />
  if (state === "login") return <Login onSignedIn={signedIn} />
  if (state === "loading") return <Skeleton full path={pathname} admin={false} />
  if (state === "error")
    return (
      <main className="signin">
        <button className="primary" onClick={() => location.reload()}>
          Workspace unavailable · Retry
        </button>
      </main>
    )
  const { user } = data
  const routes = [
    ["/", "Dashboard", FiGrid, Dashboard],
    ["/attendance", "My Attendance", FiClock, Attendance],
    ["/tasks", "My Tasks", FiCheckSquare, Tasks],
    ["/leaves", "My Leaves", FiCalendar, Leaves],
    ["/requests", "My Requests", FiInbox, Requests],
    ["/team", "My Team", FiLayers, Team],
    ["/announcements", "Announcements", FiRadio, Notices],
    ["/holidays", "Holidays", FiSun, Notices],
    ["/salary", "My Salary", FiCreditCard, Salary],
    ["/profile", "My Profile", FiUser, Profile],
    ["/settings", "Settings", FiSettings, Settings],
  ]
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
      title: "Sign out of EMS?",
      action: "Sign out",
      reload: false,
      submit: async () => {
        await auth("logout")
        location.replace("/login")
      },
    })
  const props = { ...data, admin: false, edit, run, notify }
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
          id="workspace-content"
          tabIndex={-1}
          key={pathname}
          initial={{ opacity: 0, y: 7 }}
          animate={{ opacity: 1, y: 0 }}
          className="content"
        >
          {pathname !== "/" && <h1>{title}</h1>}
          <Suspense fallback={<Skeleton path={pathname} admin={false} />}>
            <Routes>
              {routes.map(([path, name, Icon, Page]) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <>
                      {!["/profile", "/attendance"].includes(path) && <Workflow key={path} {...props} section={path.slice(1)} />}
                      <Page {...props} section={path.slice(1)} />
                      {["/profile", "/attendance"].includes(path) && <Workflow {...props} section={path.slice(1)} />}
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
        <div className="toast" role="status">
          {toast.text}
        </div>
      )}
    </div>
  )
}
