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
        <div className="space-y-3 w-64">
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
        <div className="tools">
          <Block size="h-10 w-32" />
          <Block size="w-24" />
          <Block size="w-24" />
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
  if (path === "/login" || path === "/activate")
    return (
      <div aria-label="Loading sign in" role="group" aria-busy="true" className="signin">
        <div className="atrium" />
        <div className="credentials space-y-6">
          <Block size="w-1/3" />
          <Block size="w-2/3 h-10" />
          <Block />
          <Block size="h-12" />
          <Block size="h-12" />
          <Block size="h-12" />
        </div>
      </div>
    )
  const cards = ["/settings", "/profile", "/announcements", "/holidays"].includes(path)
  const content = (
    <div
      role="group"
      aria-label="Loading workspace"
      aria-busy="true"
      className="grid min-w-0 gap-5"
    >
      {full && path !== "/" && <Block size="w-48 h-8" />}
      {path === "/" ? (
        <Dashboard admin={admin} />
      ) : cards ? (
        <div className="pairs">
          <Card />
          <Card />
        </div>
      ) : (
        <Records />
      )}
    </div>
  )
  if (!full) return content
  return (
    <>
      <aside aria-hidden="true">
        <Block size="w-32 h-8 my-4" />
        {Array.from({ length: 10 }, (_, i) => (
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
