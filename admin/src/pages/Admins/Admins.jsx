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
      <div className="flex gap-2">
        <button type="button" onClick={() => setSelected([...ADMIN_PERMISSIONS])}>
          Select all
        </button>
        <button type="button" onClick={() => setSelected([])}>
          Clear all
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {ADMIN_PERMISSIONS.map((key) => (
          <label key={key} className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={selected.includes(key)}
              onChange={() => toggle(key)}
            />
            <span>{PERMISSION_LABELS[key]}</span>
          </label>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={busy} className="primary hover-lift">
        {busy ? "Saving…" : action}
      </button>
    </form>
  )
}
export default function Admins({ admins = [], edit, run }) {
  return (
    <Table
      stickyActions
      searchKeys={["name", "email", "roleLabel", "permLabel", "status"]}
      rows={admins.map((a) => ({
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
  )
}
