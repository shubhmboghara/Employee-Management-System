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

## Cross-portal regression checklist

Use fictional accounts on an isolated development replica set. Keep SMTP disabled for these tests. Sign in to the two portals in one browser. A visible page polls every minute. Returning to a tab or focusing its window also refreshes the dashboard.

1. Request a working day of leave in the employee portal. Refocus the admin portal, approve it, and refocus the employee portal. Check the decision, notification, remaining balance and calendar. A second decision must not deduct again.
2. Assign a task, change its assignee, and check that the task and notification move together. Complete it from the new employee account, check the admin list and Kanban, then delete it and verify cleanup.
3. Promote a test employee with Salary as the only module. Select a different employee in Generate salary. With ₹25,000 basic pay and ₹1,500 deductions, verify ₹23,500 net. While the dialog stays open, revoke Salary from a separate Super Admin session. Refocus the restricted window. The dialog must close, the link must disappear and the old session must no longer return payroll data.
4. Check a shift starting at 22:30 IST after midnight. At 02:30 the elapsed time should be 4.00 hours. A second check-in must fail until checkout. After 24 hours, an unfinished shift should require correction.
5. Reject yesterday on holiday creation and date edits. Check the tomorrow calculation against the Asia/Kolkata date near midnight.

### Loading states in both portals

1. In a signed-out tab, enable network throttling and preserve the Network log. Open /login and submit an incorrect test password. The button should keep its label, show progress and block repeat submits. The error should appear in the same form.
2. Sign in successfully. Verify one login POST and a dashboard request without a second document request or another token refresh. Only the workspace may show skeletons after sign-in.
3. Reload a protected page. Check for a small session indicator, then a placeholder for the requested page. Check profile, settings, announcements, holidays and salary preview on mobile and desktop. No sign-in placeholder should appear.
4. Enable reduced motion. Check that the progress indicators remain visible without sweeping or pulsing. Refocus the window and verify that a background refresh keeps current content visible.

### Dashboard chart interactions

In the Admin Console, hover a team segment, move the pointer slowly onto **Click for details →**, pause, then click the button. Verify the original team stays selected and its member dialog opens. Repeat near a segment boundary, on a weekly attendance bar and on a payroll month. Verify that clicking the chart directly still opens the same details, and that leaving the chart and popover dismisses the popover.

### Responsive portal checks

Compare both login screens and all sidebar destinations at 1390, 390 and 320 CSS pixels. Check mobile record labels, action buttons, search, sorting direction, paging, filtered results and the attendance code legend. At desktop width verify column sorting and printable reports. Open the navigation drawer, account menu, notifications, employee form, profile editor and task boards. Check that controls stay within the viewport and the drawer close button is fully visible.

### Holiday calendar

Open Holidays in both portals. Check month navigation across December and January, Today, weekly days off, and selecting an upcoming holiday. On mobile, tap a marked date and verify the full title and date below the calendar. On an isolated test database, select a vacant future date as an admin and verify the prefilled date. Publish, rename and delete the holiday. Refresh the employee view after each change and verify that it remains read-only. Confirm the Announcements page still shows notices.

### Task views

With isolated demo data, open Tasks in both portals. Check overdue, today, the next seven days, later and completed counts. Filter by priority and a deadline group, then switch between Deadlines, Kanban and List. Verify the same tasks remain. Clear an empty search. Open task details, update an employee task to Completed with remarks, then refresh the admin page and search for those remarks. Confirm the task moved out of its previous deadline group.

### HR workflow checks

Use the isolated backend suite for ownership, duplicate correction submissions, rejection and resubmission, leave refund idempotency, photo document verification, HR permission boundaries, draft approval restrictions and payment references. For manual tests use only synthetic records. In two separate portals, submit an emergency contact and an image, approve the image as HR, and refresh My Profile. Submit a past shift correction and check that approval updates attendance. Approve a future leave, submit a cancellation, approve it and inspect the balance. Choose an unused payroll month, check that the draft is hidden from the employee, finalize it, record a payment and verify the audit entries. Revise basic pay and compare the prior payslip against the saved snapshot.

### Workplace regression checks
- Run the backend suite on a local replica set. It checks reporting cycles, team field restrictions, the PDF signature, request ownership and duplicate decisions, equipment isolation and permission boundaries.
- Open both portals in separate browser sessions. Submit a request from My Requests, approve it in Request centre, and confirm the employee receives the response on the next refresh.
- Assign a manager, a shift and equipment. Check My Team and download the PDF. Return the item, verify its return date and try assigning its tag again.
- Check the dashboard and both new pages at 320, 390, 820 and 1390 pixels. Expand department performance and verify Leave overview still has department headcounts.
