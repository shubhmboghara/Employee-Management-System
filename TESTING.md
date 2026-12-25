# Verification guide

Use the development environment from README.md. In `backend` run `npm test`. The test requires a URI with database name `ems_demo` and permission to create and drop a temporary sibling database. A local replica set or MongoDB Atlas is recommended. The script creates a randomly named `ems_test` database, starts Express on an ephemeral loopback port and sends real HTTP requests. It drops only its temporary database in the final cleanup. No external SMTP or ImageKit account is needed.

Automated checks cover blocked origins, missing request header, login, token rotation and replay, activation and OTP reuse, department deletion protection, profile field restrictions, invalid photo bytes, check-in and check-out conflicts, overlapping leave, approval and transaction rollback, duplicate payroll, invalid salary amounts (`NaN` rejected), already-paid conflict (`409`), leave balance cap (`400`), `weeklyOff` uniqueness/`<7` validation, PDF access, task ownership, private dashboard data, session revocation on deactivation and reactivation, notification single read and read-all, resend invite conflict on verified users, change password, logout, and **Super Admin + 9-module RBAC** (promote, invalid permission rejection, missing `permissions` `400`, projected employee summary on `/dashboard`, immediate permission updates, Super Admin protection, and demote/revoke back to Employee).

In both `frontend` and `admin`, run `npm test` and `npm run build`. To repeat UI checks, start all three development servers. Use desktop and narrow mobile widths (`390×844`).

- Log in with each role (Employee, restricted Admin, and Super Admin) and visit every permitted menu page. Refresh the page and verify clean default light styling. Check the menu, keyboard focus, dropdown `Escape`/outside-click dismissal, and modal dismissal.
- Create and delete an unused department. Search employees, sort and move between pages. View an employee and edit permitted optional fields.
- On **Employees**, promote a verified employee with limited permissions (e.g., `Attendance` and `Leave Management`), sign in on the Admin Console in another window, confirm restricted sidebar/dashboard/route guards, update permissions live, and revoke back to Employee.
- Open Reports and choose Attendance. Pick a calendar month using the range fields. Filter by department and employee. Compare CSV and print preview with the visible results.
- Open Salary and download a PDF. Check gross and net against the table. Try assigning a task, viewing its notification in an employee session, and completing it on the board. Test **Mark all read** in Notifications.
- To test live integrations, configure SMTP and ImageKit, restart the API and create an account using an inbox you control. Verify activation, password recovery, valid image upload and rejection of files larger than 2 MiB. Live third-party delivery requires your credentials.

## Attendance, reporting and RBAC regression checks

Run `npm test` in `frontend` to check missing checkouts, completed hours, inferred calendar days and all six report filters. Run `npm test` in `admin` to also verify the `can(user, permission)` RBAC helper and default admin permission set. The backend suite also covers holiday creation and edits, closure enforcement, attendance corrections, office settings, directory edits, cancellation and rejection, balance changes, historical salary snapshots, task edits and password recovery.

In Reports, select a custom attendance range and switch to Salary. Verify that Salary uses its own range, then return to Attendance and confirm that the previous selection remains. Download each CSV and preview a printed report. On an office holiday, verify that a worker without an open shift sees a disabled attendance action. An unfinished shift from an earlier day should read “Missing checkout” until an admin records the correct times.
