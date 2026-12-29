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
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-medium text-[var(--muted)]">
          {selected.length} of {ADMIN_PERMISSIONS.length} selected
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSelected([...ADMIN_PERMISSIONS])}
            className="btn-outline text-xs"
          >
            Select all
          </button>
          <button
            type="button"
            onClick={() => setSelected([])}
            className="btn-outline text-xs"
          >
            Clear all
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--line)]">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--line)] bg-[var(--soft)] text-xs uppercase tracking-wider text-[var(--muted)]">
              <th className="px-4 py-2.5 font-semibold">Module / Permission</th>
              <th className="px-4 py-2.5 text-right font-semibold">Allow</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {ADMIN_PERMISSIONS.map((key) => {
              const checked = selected.includes(key)
              const id = "perm-" + key
              return (
                <tr key={key} className="transition-colors hover:bg-[var(--soft)]">
                  <td className="p-0 font-medium">
                    <label
                      htmlFor={id}
                      className="flex w-full cursor-pointer items-center px-4 py-3 font-medium"
                    >
                      {PERMISSION_LABELS[key]}
                    </label>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <input
                      id={id}
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(key)}
                      className="ml-auto h-4 w-4 cursor-pointer accent-[var(--brand)]"
                    />
                  </td>
                </tr>
              )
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
      <div className="context-strip">
        <span className="flex items-center gap-2">
          <FiShield aria-hidden="true" className="text-[var(--brand)]" />
          <span>
            To promote an active, verified employee, open <strong>Employees → Access → Make Admin</strong>.
          </span>
        </span>
        <Link to="/employees">Open employees →</Link>
      </div>
      <div className="request-states" role="group" aria-label="Access level">
        {Object.entries(scopes).map(([label, list]) => (
          <button type="button" key={label} aria-pressed={scope === label} onClick={() => select(label)}>
            {label}<strong>{list.length}</strong>
          </button>
        ))}
      </div>
      <Table
        key={scope}
        emptyText="No admins with this access level"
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
            <span className="text-xs text-[var(--muted)] pr-1">Protected</span>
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
                <>
                  <span className="record-actions-sep" aria-hidden="true" />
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
                    Revoke
                  </button>
                </>
              )}
            </>
          )
        }
      />
    </>
  )
}
