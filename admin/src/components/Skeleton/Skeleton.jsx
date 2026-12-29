import "./Skeleton.css"

function Block({ size = "" }) {
  return <span aria-hidden="true" className={"skeleton " + size} />
}

const repeat = (count, render) => Array.from({ length: count }, (_, index) => render(index))

function Rows({ count = 4, icon = false }) {
  return repeat(count, i => (
    <div className="flex items-center gap-3 py-3" key={i}>
      {icon && <Block size="size-9 shrink-0 rounded-full" />}
      <Block size={i % 2 ? "w-1/3" : "w-2/5"} />
      <Block size="ml-auto w-1/4" />
    </div>
  ))
}

function Panel({ children }) {
  return (
    <section className="panel space-y-3 min-w-0">
      <Block size="h-5 w-2/5" />
      {children || <Rows />}
    </section>
  )
}

function Tools({ count = 2 }) {
  return <div className="flex flex-wrap gap-3">
    {repeat(count, i => <Block key={i} size="h-11 flex-1 min-w-24 max-w-64" />)}
  </div>
}

function Records() {
  return (
    <section className="panel space-y-4">
      <Block size="h-11 max-w-xs" />
      <div className="hidden min-[1025px]:block">
        <Block size="h-9" />
        <Rows count={7} icon />
      </div>
      <div className="grid gap-3 min-[700px]:grid-cols-2 min-[1025px]:hidden">
        {repeat(2, i => <div className="rounded-xl border border-[var(--line)] p-3" key={i}>
          <Block size="h-9" /><Rows count={4} />
        </div>)}
      </div>
    </section>
  )
}

function Calendar() {
  return (
    <div className="grid gap-4 min-[900px]:grid-cols-[1.8fr_1fr]">
      <Panel>
        <div className="grid grid-cols-7 gap-2">
          {repeat(42, i => <Block key={i} size={i < 7 ? "h-4" : "h-10 sm:h-14"} />)}
        </div>
      </Panel>
      <Panel />
    </div>
  )
}

function Ring() {
  return <Panel>
    <div className="flex flex-wrap items-center gap-5 py-5">
      <Block size="size-36 rounded-full mx-auto" />
      <div className="flex-1 min-w-28"><Rows count={5} /></div>
    </div>
  </Panel>
}

function Dashboard({ admin }) {
  return (
    <>
      <div className="overview">
        <div className="space-y-3 w-64 max-w-full"><Block size="h-8" /><Block size="w-4/5" /></div>
        <Block size="h-11 w-full sm:w-36" />
      </div>
      {admin ? <>
        <div className="metrics">
          {repeat(4, i => (
            <div key={i} className="metric space-y-2">
              <Block size="h-3 w-1/2" />
              <Block size="h-7 w-1/3" />
              <Block size="h-3 w-3/4" />
            </div>
          ))}
        </div>
        <section className="panel priorities space-y-3">
          <Block size="h-3 w-36" />
          <div className="flex flex-wrap gap-2">
            {repeat(4, i => <Block key={i} size="h-8 w-36" />)}
          </div>
        </section>
        <div className="charts">
          <Panel>
            <div className="flex items-end justify-around gap-3 h-48">
              {[55, 80, 42, 94, 65, 75, 48].map(height => (
                <span key={height} className="skeleton w-7" style={{ height: height + "%" }} />
              ))}
            </div>
          </Panel>
          <Ring />
        </div>
        <div className="charts"><Panel /><Panel /></div>
        <div className="dash-feed"><Panel /><Panel /><Panel /></div>
      </> : <>
        <div className="grid gap-4 min-[700px]:grid-cols-2">
          <Panel><Block size="h-8 w-1/3" /><Block size="w-3/4" /></Panel>
          <Panel><Block size="h-20" /></Panel>
          <Ring />
          <div className="grid gap-4"><Panel><Rows count={3} icon /></Panel><Panel><Rows count={1} /></Panel></div>
        </div>
        <div className="grid gap-4 md:grid-cols-3"><Panel /><Panel /><Panel /></div>
      </>}
    </>
  )
}

function Layout({ path, admin }) {
  switch (path) {
    case "/attendance":
      return <>{admin ? <Tools /> : <Panel><Rows count={1} /></Panel>}<Calendar /></>
    case "/holidays":
      return <Calendar />
    case "/announcements":
      return <div className="grid gap-4 md:grid-cols-[1fr_2fr]">
        <Panel><Block size="h-10" /><Rows count={3} /></Panel>
        <Panel><Block size="h-8 w-2/3" /><Block /><Block size="w-3/4" /></Panel>
      </div>
    case "/departments":
    case "/designations":
      return <><Tools /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {repeat(6, i => <Panel key={i}><Rows count={1} icon /><Block size="h-2" /><Block size="w-1/3" /></Panel>)}
      </div></>
    case "/team":
      return admin ? <Records /> : <><div className="pairs"><Panel /><Panel /></div><Records /></>
    case "/settings":
    case "/profile":
      return <>
        <section className="panel flex items-center gap-4">
          <Block size="size-16 shrink-0 rounded-full" />
          <div className="space-y-3 w-48"><Block size="h-6 w-2/3" /><Block /></div>
        </section>
        <div className="pairs"><Panel /><Panel /></div>
      </>
    case "/salary":
      return <>
        <Block size={admin ? "h-16" : "h-11 ml-auto w-60 max-w-full"} />
        <div className="salary-summary">
          {repeat(3, i => <div key={i} className="salary-stat space-y-2">
            <Block size="w-2/3" /><Block size="h-6 w-1/2" /><Block size="w-1/3" />
          </div>)}
        </div>
        <Records />
      </>
    case "/tasks":
      return <><Tools count={3} /><Block size="h-9 max-w-md" />
        <Panel><Rows icon count={3} /></Panel><Panel><Rows icon count={2} /></Panel></>
    case "/leaves":
      return <>
        <div className="leave-tools"><Block size="h-20" /><Block size="h-20" /></div>
        {!admin && <Panel><Tools count={3} /></Panel>}
        <Tools count={5} /><Records />
      </>
    case "/reports":
      return <><Tools count={6} /><Records /></>
    case "/requests":
      return <><Block size="w-2/3" /><Tools count={5} /><Records /></>
    case "/employees":
      return <><Block size="h-16" /><Tools /><Records /></>
    case "/admins":
      return <><Block size="h-20" /><Tools count={4} /><Records /></>
    default:
      return <Dashboard admin={admin} />
  }
}

export default function Skeleton({ path = "/", admin = true, full = false }) {
  const dashboard = ["/", "/login", "/activate"].includes(path)
  const ownTitle = admin && ["/employees", "/departments", "/designations", "/salary", "/tasks", "/announcements", "/holidays"].includes(path)
  const content = (
    <div role="status" aria-label="Loading workspace" aria-busy="true"
      className="grid grid-cols-1 gap-4 min-w-0 delayed-placeholder">
      {!dashboard && (full || ownTitle) && <div className="row">
        <Block size="w-44 h-8" />{ownTitle && <Block size="w-28 h-10" />}
      </div>}
      <Layout path={path} admin={admin} />
    </div>
  )
  if (!full) return content
  return <>
    <aside aria-hidden="true" className="pending-sidebar">
      <Block size="w-32 h-8 mb-3 shrink-0" />
      {(admin ? [1, 4, 4, 2, 2, 2] : [1, 4, 3, 3]).map((count, i) => (
        <div key={i} className="flex flex-col justify-around" style={{ flex: count }}>
          {i > 0 && <Block size="w-16 h-2" />}
          {repeat(count, j => <Block key={j} size="w-3/4 h-3" />)}
        </div>
      ))}
    </aside>
    <div className="workspace">
      <header className="row"><Block size="w-32" /><Block size="size-9 rounded-full" /></header>
      <main className="content">{content}</main>
    </div>
  </>
}
