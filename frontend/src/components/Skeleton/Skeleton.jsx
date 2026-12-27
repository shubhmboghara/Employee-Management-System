import "./Skeleton.css"

function Block({ size = "" }) {
  return <span aria-hidden="true" className={"skeleton " + size} />
}

function Card() {
  return (
    <div className="panel space-y-4">
      <Block size="w-2/5" />
      <Block size="h-8 w-1/4" />
      <Block size="w-3/5" />
    </div>
  )
}

function Dashboard({ admin }) {
  return (
    <>
      <div className="overview">
        <div className="space-y-3 w-64 max-w-full">
          <Block size="h-8" />
          <Block size="w-4/5" />
        </div>
        <Block size="h-10 w-36" />
      </div>
      {admin ? (
        <>
          <div className="metrics">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} />
            ))}
          </div>
          <div className="charts">
            <div className="panel">
              <Block size="w-2/5" />
              <div className="flex items-end justify-around gap-3 h-52 mt-4">
                {[55, 80, 42, 94, 65, 75, 48].map((height) => (
                  <span
                    key={height}
                    aria-hidden="true"
                    className="skeleton w-8"
                    style={{ height: height + "%" }}
                  />
                ))}
              </div>
            </div>
            <div className="panel">
              <Block size="w-2/3" />
              <div className="distribution">
                <Block size="size-36 rounded-full" />
                <div className="grow space-y-4">
                  <Block />
                  <Block />
                  <Block />
                  <Block />
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="pairs">
          {[1, 2].map(i => (
            <div className="panel space-y-4" key={i}>
              <Block size="w-36 h-6" />
              <Block size="w-full h-16" />
            </div>
          ))}
        </div>
      )}
      <div className="pairs">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} />
        ))}
      </div>
    </>
  )
}

function Records() {
  return (
    <>
      <div className="tools">
        <Block size="w-40 h-10" />
        <Block size="w-32 h-10" />
      </div>
      <div className="panel">
        <Block size="h-10 w-1/3" />
        {Array.from({ length: 7 }, (_, i) => (
          <div className="item row" key={i}>
            <Block size="size-9 rounded-full" />
            <Block size="w-1/4" />
            <Block size="w-1/5" />
            <Block size="w-1/6" />
          </div>
        ))}
      </div>
    </>
  )
}

export default function Skeleton({ path = "/", admin = true, full = false }) {
  const dashboard = ["/", "/login", "/activate"].includes(path)
  const notices = ["/announcements", "/holidays"].includes(path)
  const content = (
    <div
      role="group"
      aria-label="Loading workspace"
      aria-busy="true"
      className={full ? "grid min-w-0 gap-5" : "grid min-w-0 gap-5 delayed-placeholder"}
    >
      {full && !dashboard && <Block size="w-48 h-8" />}
      {dashboard ? (
        <Dashboard admin={admin} />
      ) : ["/departments", "/designations", "/announcements"].includes(path) ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map(i => <section key={i} className="panel space-y-4">
            <Block size="size-10" /><Block size="w-2/3" /><Block size="w-full" />
          </section>)}
        </div>
      ) : notices ? (
        [1, 2, 3].map((i) => (
          <section className="panel space-y-3" key={i}>
            <Block size="w-1/4" />
            <Block size="w-3/4" />
          </section>
        ))
      ) : path === "/profile" ? (
        <>
          <section className="panel flex items-center gap-4">
            <Block size="size-16 rounded-full" />
            <Block size="w-1/3 h-6" />
          </section>
          <div className="pairs">
            {[1, 2].map(i => <section className="panel space-y-6" key={i}>
              <Block size="w-1/3 h-6" />
              {[1, 2, 3, 4, 5].map(j => <Block key={j} size="w-full" />)}
            </section>)}
          </div>
        </>
      ) : path === "/settings" ? (
        <div className="pairs">
          {[1, 2].map((i) => (
            <section key={i} className="panel space-y-5">
              <Block size="w-1/3" />
              <Block size="h-10" />
              <Block size="h-10" />
              <Block size="h-10 w-32" />
            </section>
          ))}
        </div>
      ) : (
        <Records />
      )}
    </div>
  )
  if (!full) return content
  return (
    <>
      <aside aria-hidden="true" className="pending-sidebar">
        <Block size="w-32 h-8 my-4" />
        {Array.from({ length: admin ? 15 : 11 }, (_, i) => (
          <Block key={i} size="w-4/5 my-4" />
        ))}
      </aside>
      <div className="workspace">
        <header className="row">
          <Block size="w-32" />
          <Block size="size-9 rounded-full" />
        </header>
        <main className="content">{content}</main>
      </div>
    </>
  )
}
