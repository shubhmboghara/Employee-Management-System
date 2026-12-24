# Verification guide

Use the development environment from README.md. In backend run `npm test`. The test requires a URI with database name ems_demo and permission to create and drop a temporary sibling database. A local replica set is recommended. The script creates a randomly named ems_test database, starts Express on an ephemeral loopback port and sends real HTTP requests. It drops only its temporary database in the final cleanup. No external SMTP or Cloudinary account is needed.

Automated checks cover blocked origins, missing request header, login, token rotation and replay, activation and OTP reuse, department deletion protection, profile field restrictions, invalid photo bytes, check-in and check-out conflicts, overlapping leave, approval and transaction rollback, duplicate payroll, PDF access, task ownership, private dashboard data, session revocation on deactivation and reactivation, notification read state, change password and logout.

In frontend run `npm run build`. To repeat UI checks, start both development servers. Use desktop and narrow mobile widths.

- Log in with each role and visit every menu page. Refresh the page and toggle dark mode. Check the menu, keyboard focus and modal dismissal.
- Create and delete an unused department. Search employees, sort and move between pages. View an employee and edit a permitted field.
- Open Reports and choose Attendance. Pick a calendar month using the range fields. Filter by department and employee. Compare CSV and print preview with the visible results.
- Open Salary and download a PDF. Check gross and net against the table. Try assigning a task, viewing its notification in an employee session, and completing it on the board.
- To test live integrations, configure SMTP and Cloudinary, restart the API and create an account using an inbox you control. Verify activation, password recovery, valid image upload and rejection of files larger than 2 MiB. Live third-party delivery requires your credentials.

## Attendance and reporting regression checks

Run `npm test` in frontend to check missing checkouts, completed hours, inferred calendar days and all six report filters. The backend suite also covers holiday creation and edits, closure enforcement, attendance corrections, office settings, directory edits, cancellation and rejection, balance changes, historical salary snapshots, task edits and password recovery.

In Reports, select a custom attendance range and switch to Salary. Verify that Salary uses its own range, then return to Attendance and confirm that the previous selection remains. Download each CSV and preview a printed report. On an office holiday, verify that a worker without an open shift sees a disabled attendance action. An unfinished shift from an earlier day should read “Missing checkout” until an admin records the correct times.
