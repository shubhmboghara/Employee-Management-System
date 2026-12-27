import { Link } from "react-router-dom"
import { FiShield } from "react-icons/fi"
import { useState } from "react"
import { updateAdminPermissions, demoteAdmin } from "../../api/employeeApi"
import Table, { badge, person } from "../../components/Table/Table"
import { ADMIN_PERMISSIONS, PERMISSION_LABELS } from "../../utils/rbac"
export function PermissionPicker({ initial = [], action = "Save permissions", onSave }) {
  const [selected, setSelected] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("")
  const toggle = (key) =>
    setSelected((prev) => (prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]))
  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setError("")
    try {
      await onSave(selected.join(","))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={save} className="grid gap-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium opacity-70">
          {selected.length} of {ADMIN_PERMISSIONS.length} selected
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSelected([...ADMIN_PERMISSIONS])}
            className="btn-outline text-xs px-3 py-1"
          >
            Select all
          </button>
          <button
            type="button"
            onClick={() => setSelected([])}
            className="btn-outline text-xs px-3 py-1"
          >
            Clear all
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--border)]">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--bg)] text-xs uppercase tracking-wider opacity-70">
              <th className="px-4 py-2.5 font-semibold">Module / Permission</th>
              <th className="px-4 py-2.5 text-right font-semibold">Allow</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {ADMIN_PERMISSIONS.map((key) => {
              const checked = selected.includes(key);
              return (
                <tr
                  key={key}
                  onClick={() => toggle(key)}
                  className="cursor-pointer transition-colors hover:bg-[var(--bg)]"
                >
                  <td className="px-4 py-2.5 font-medium">
                    {PERMISSION_LABELS[key]}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(key)}
                      onClick={(e) => e.stopPropagation()}
                      className="h-4 w-4 cursor-pointer accent-[var(--primary)]"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={busy} className="primary hover-lift">
        {busy ? "Saving…" : action}
      </button>
    </form>
  )
}
export default function Admins({ admins = [], edit, run }) {
  const [scope, select] = useState("All")
  const scopes = {
    All: admins,
    "Super admin": admins.filter(a => a.isSuperAdmin),
    "Module access": admins.filter(a => !a.isSuperAdmin && a.permissions?.length),
    "No modules": admins.filter(a => !a.isSuperAdmin && !a.permissions?.length),
  }
  return (
    <>
      <section className="panel row flex-wrap">
        <div className="flex items-center gap-4">
          <FiShield className="size-11 shrink-0 rounded-xl bg-[var(--tint)] p-3 text-[var(--brand)]" />
          <div>
            <h2>Admin access</h2>
            <p>Use Make Admin on an active, verified employee to grant access.</p>
          </div>
        </div>
        <Link to="/employees">View employees →</Link>
      </section>
      <div className="request-states" role="group" aria-label="Access level">
        {Object.entries(scopes).map(([label, list]) => (
          <button key={label} aria-pressed={scope === label} onClick={() => select(label)}>
            {label}<strong>{list.length}</strong>
          </button>
        ))}
      </div>
      <Table
        key={scope}
        emptyText="No admins with this access level"
        stickyActions
        searchKeys={["name", "email", "roleLabel", "permLabel", "status"]}
        rows={scopes[scope].map((a) => ({
          ...a,
          roleLabel: a.isSuperAdmin ? "Super Admin" : "Admin",
          permLabel: a.isSuperAdmin
            ? "Full access"
            : (a.permissions || []).map((p) => PERMISSION_LABELS[p] || p).join(" "),
          status: a.active ? "Active" : "Inactive",
        }))}
        columns={{
          name: person,
          email: null,
          role: (a) => badge(a.roleLabel),
          permissions: (a) =>
            a.isSuperAdmin ? (
              badge("Full access")
            ) : a.permissions?.length ? (
              <div className="flex flex-wrap gap-1">
                {a.permissions.map((p) => (
                  <span key={p} className="badge">
                    {PERMISSION_LABELS[p] || p}
                  </span>
                ))}
              </div>
            ) : (
              badge("None")
            ),
          status: (a) => badge(a.status),
        }}
        actions={(row) =>
          row.isSuperAdmin ? (
            <p>Protected</p>
          ) : (
            <>
              <button
                type="button"
                className="btn-outline"
                onClick={() =>
                  edit({
                    title: "Permissions · " + row.name,
                    content: (
                      <PermissionPicker
                        initial={row.permissions || []}
                        onSave={(perms) =>
                          run(
                            () => updateAdminPermissions(row._id, perms),
                            "Permissions updated",
                          )
                        }
                      />
                    ),
                  })
                }
              >
                Permissions
              </button>
              {row.employeeId && (
                <button
                  type="button"
                  className="btn-danger"
                  onClick={() =>
                    edit({
                      title: "Revoke admin access for " + row.name + "?",
                      action: "Revoke Admin",
                      message: row.name + " returned to Employee",
                      submit: () => demoteAdmin(row._id),
                    })
                  }
                >
                  Revoke Admin
                </button>
              )}
            </>
          )
        }
      />
    </>
  )
}
