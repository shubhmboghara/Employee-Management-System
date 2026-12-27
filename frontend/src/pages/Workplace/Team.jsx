import { useState } from "react"
import { FiDownload } from "react-icons/fi"
import { downloadCard } from "../../api/workplaceApi"
import Table, { person, formatDate } from "../../components/Table/Table"
import Assets from "./Assets"
import "./Team.css"

export default function Team(props) {
  const { team = [], manager, settings, user, notify } = props
  const [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true)
    try {
      await downloadCard()
    } catch (error) {
      notify(error.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="pairs">
        <section className="panel identity">
          <div className="row"><strong>{settings.company}</strong><span>EMPLOYEE ID</span></div>
          <div className="identity-owner">{person(user)}</div>
          <p>{user.designation?.name} · {user.department?.name}</p>
          <div className="row flex-wrap">
            <p>Joined {formatDate(user.joiningDate)}</p>
            <button className="btn-outline" disabled={busy} aria-busy={busy} onClick={save}>
              <FiDownload /> Download ID
            </button>
          </div>
        </section>
        <section className="panel space-y-4">
          <h2>Reporting manager</h2>
          {manager ? <>{person(manager)}<p>{manager.email}</p></> : <p>No active manager assigned</p>}
          <div className="row flex-wrap"><strong>Shift · IST</strong>
            <span>{user.shiftStart || settings.startTime} – {user.shiftEnd || settings.endTime}</span>
          </div>
          {settings.contactEmail && <p>Company contact · {settings.contactEmail}</p>}
        </section>
      </div>
      <h2>{user.department?.name} · {team.length} members</h2>
      <Table rows={team} columns={{ name: person, designation: null, email: null }} />
      <Assets {...props} />
    </>
  )
}
