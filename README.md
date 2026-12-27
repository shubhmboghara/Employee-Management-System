# Employee Management System (EMS)

TYBCA Semester 6 • Full Stack Development

Employee Management System (EMS) is a standalone MERN project for **Super Admin**, **Admin**, and **Employee** accounts with **module-level RBAC**. The portals use React 19, Vite, Tailwind v4, Redux Toolkit, React Router, Axios, NProgress, Framer Motion, React Icons and Recharts. Express 5 and Mongoose handle the API. The project adapts Local-Vibe's folder conventions, response utilities and service pattern.

[REST API](API.md) · [Database relationships](DATABASE.md) · [Test guide](TESTING.md)

## Live deployment

| Component | Host | URL |
|---|---|---|
| Admin Console (`admin/`) | Vercel | https://ems-admin-shubham.vercel.app |
| Employee Portal (`frontend/`) | Vercel | https://ems-employee-shubham.vercel.app |
| Backend API (`backend/`) | Render (Node.js) | https://ems-backend-nsna.onrender.com |

Both Vercel portals proxy `/api/*` to Render via `vercel.json` rewrites so `HttpOnly; Secure; SameSite=Strict` refresh cookies stay same-origin. On Render's free tier, the API sleeps when idle—open the backend URL ~1–2 minutes before a live demo to wake it up.

## Role-based access control (RBAC)

- **Super Admin** (`role: "Admin"`, `isSuperAdmin: true`): Full access across every module and system setting. Can promote active, verified employees to Admin, update any regular admin's permissions instantly, and revoke/demote regular admins back to Employee. Protected from demotion or permission edits.
- **Admin** (`role: "Admin"`, `isSuperAdmin: false`): Accesses only the modules granted in their `permissions` array (`employees`, `directory`, `attendance`, `leaves`, `salary`, `tasks`, `notices`, `reports`, `settings`). Newly promoted admins default to all modules except `settings`. Every API endpoint, dashboard snapshot, sidebar link, and route enforces these permissions.
- **Employee** (`role: "Employee"`): Employee Portal only (own profile, attendance, leaves, salary, tasks, notices, notifications).

## Run locally

Install Node.js 24 LTS (or newer LTS) with npm. Use MongoDB Atlas or MongoDB Community 8 with a replica set. Transactions protect employee creation, leave decisions and related records. Standalone MongoDB without a replica set cannot run these workflows.

For Atlas, create a database user, allow your IP address and use a connection string with the database name `ems_demo` before the query string. For a local server, run these commands in separate terminals with MongoDB and mongosh on PATH. Use an unused port or stop any conflicting local service first.

```sh
mkdir -p ~/ems-db
mongod --dbpath ~/ems-db --replSet rs0 --bind_ip 127.0.0.1
```

Initialize this new replica set once.

```sh
mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27017"}]})'
```

From the project root, install the backend.

```sh
cd backend
npm ci
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Run the last command twice for two independent secrets. Edit `backend/.env` locally. Never commit it.

| Variable | Value |
|---|---|
| NODE_ENV | development for a classroom demo |
| PORT | 7800 |
| mongoDb | MongoDB URI, local replica set example supplied |
| corsOrigin | `http://localhost:3001,http://localhost:3002` with no trailing slashes. Separate additional exact origins by commas. The first receives activation links. |
| ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET | Separate random values of at least 32 characters |
| ADMIN_EMAIL, ADMIN_PASSWORD | Your initial admin credentials |
| DEMO_PASSWORD | Shared fictional employee password for the development seed only |
| SMTP_URL, MAIL_FROM | Nodemailer SMTP connection URL and authorized sender (optional in development) |
| TRUST_PROXY | Set to `1` behind a reverse proxy (e.g., Render) for accurate rate limiting |
| IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, IMAGEKIT_URL_ENDPOINT | ImageKit API credentials and URL endpoint for employee/profile photo uploads |

Passwords need at least eight characters, including a letter and number, with a maximum of 72 UTF-8 bytes. For local development without SMTP, the server prints activation and reset codes to its own terminal. Keep this terminal private. To deliver mail, configure both SMTP fields. ImageKit is optional for avatar delivery. Without its private key, the account stores a small JPEG thumbnail in MongoDB.

Choose one seed on a fresh database. Seeds refuse an existing admin.

```sh
npm run demo
npm run dev
```

The demo requires development mode and a database ending in `_demo`. It inserts one **Super Admin**, 15 fictional employees, five departments, five designations, attendance, balances, leave requests, six months of salaries, tasks, announcements, notifications and holidays. Use `npm run seed` instead for only the initial Super Admin. Remove seed credentials from the environment after provisioning.

In separate terminals from the root, start the Employee Portal (`frontend/`) and Admin Console (`admin/`).

```sh
cd frontend
npm ci
cp .env.example .env
npm run dev
```

```sh
cd admin
npm ci
cp .env.example .env
npm run dev
```

- **Employee Portal:** `http://localhost:3001` — employee accounts only (`emp001@example.test` to `emp015@example.test`, using your `DEMO_PASSWORD`).
- **Admin Console:** `http://localhost:3002` — admin accounts only (using `ADMIN_EMAIL` and `ADMIN_PASSWORD`).

Each portal uses its own app bundle, port/subdomain, portal-scoped auth endpoints, and refresh cookie (`refreshToken` vs `adminRefreshToken`), so Admin and Employee sessions can stay open simultaneously in the same browser. A new login replaces the prior session for the same account.

## Practical demonstration

1. Open **Admin Console** and **Employee Portal** side-by-side in the same browser (each uses its own refresh cookie).
2. As **Super Admin**, create a department and designation, then add an employee. New accounts receive a six-digit activation code (and **Resend code** is available if SMTP fails). Activate the account on `/activate` to set the password and verify email.
3. On **Employees**, click **Make Admin** on a verified employee, grant only `Attendance` and `Leave Management`, and sign in to the Admin Console as that user in an incognito window to verify module-level RBAC. Update permissions or **Revoke Admin** from **Admins**.
4. As Employee, check in, check out and inspect the monthly calendar. Request future leave. As Admin, approve it and verify both the balance and attendance update atomically.
5. Create a salary draft for an unused employee and month. In Payroll review approve it and mark it paid, then download the PDF as Employee. Demo salaries already cover the last six months.
6. Assign a task and switch to the board. Update progress as Employee. Check notifications (including **Mark all read**) and export a filtered report as Admin.

## Project layout and decisions

- `backend/server.js` starts the API. `src/app.js` configures CORS, security headers, cookies, routes and errors. Routes enforce RBAC permissions (`superAdminOnly` and `requirePermission`). Controllers extract and validate input. Services handle business rules and Mongoose operations.
- `frontend/` owns the Employee Portal (port 3001) and `admin/` owns the standalone Admin Console (port 3002). Both use a clean default light interface. Each app's `src/api` owns HTTP requests and its shared refresh promise. Redux holds the current workspace snapshot. Forms, filters and dialogs use component state.
- The API returns a role- and permission-scoped workspace snapshot. The client refreshes after changes and every minute while the tab is visible. Charts, search, sorting, pagination and report filters operate on this snapshot. This suits a classroom dataset. Larger deployments should move pagination and aggregation to the database.
- Business dates use Asia/Kolkata. Office defaults are 09:30–18:00, Sunday off (1–6 unique days configurable via checkboxes). Late means after the configured start minute. Working less than half the scheduled shift gives Half Day. Corrections require a reason. Approved leave takes precedence over corrections.
- Leave defaults to **Calendar days**, including both endpoints. In Settings, choose **Working days** to exclude company holidays and weekly days off from both balance deductions and leave attendance. Both policies require at least one working day. New requests retain their policy through approval. If a calendar edit changes the day count before approval, the employee must cancel and resubmit. Requests are limited to 366 days. Unpaid leave has no balance limit. Admins maintain balances manually (capped at 365 days). Balances do not renew automatically.
- **Email notifications (Nodemailer):** All emails send as branded HTML with plain-text fallback via `backend/src/services/mail.service.js` (non-OTP emails are best-effort after DB commit so SMTP issues never roll back writes). Covers activation/reset OTPs, account activated/password reset/changed, email-change old-address warning, deactivate/reactivate, admin promote/permissions/demote, employment detail updates (salary/department/designation/type), attendance corrections, leave apply/approve/reject/cancel/balance updates, salary slip ready + **paid PDF receipts**, task assign/reassign/edit/status/complete/delete, office schedule updates, and BCC broadcasts (batched by 50) for announcements and holiday add/update/cancel. Scheduled cron reminders (daily digests, missing check-out, overdue tasks) require an external scheduler and are not built in.
- Missing attendance is derived from the current calendar and active roster after joining. A person without a check-in on a working day counts as absent, including today. Stored attendance, leave and salary records survive deactivation. Changing office settings can change inferred past days.
- Payroll uses whole rupees. Gross equals basic plus allowances and bonus. Net equals gross less deductions. PDF slips display INR. No automatic tax, bank transfer or statutory processing is performed.

## Build and deployment

Run `npm run build` inside both `frontend/` and `admin/`. Serve each `dist/` on its own origin/subdomain with an SPA fallback to `index.html`. When deploying the portals on Vercel and the Express API on Render, add `vercel.json` rewrites proxying `/api/:path*` to Render and leave `VITE_API_BASE_URL` empty so `SameSite=Strict` refresh cookies stay same-origin. Run `npm start` inside `backend/` with `NODE_ENV=production`, `TRUST_PROXY=1`, HTTPS origins in `corsOrigin`, SMTP, and optional ImageKit credentials configured. Use a separate database and keep secrets in server environment variables. The built-in authentication limiter is per process. Never enable demo seed or console codes in production.

## HR workflows

- **Attendance → Attendance corrections** lets an employee submit both times for a completed same-day shift in IST, including a missing check-in or checkout. Approval calculates the shift status against the current office schedule. A changed record requires rejection and a fresh request.
- **My Profile → Onboarding & documents** shows account activation, service duration, emergency contact, career events and verification. The five equally weighted checks use activation, phone and address, emergency contact, verified identity and verified education. Employment evidence is optional. This checklist does not restrict login.
- **Employees → Onboarding & documents** lets authorized HR staff select a person, inspect an image and verify or reject it. Uploads replace one category at a time. An expiry reminder appears in the portal 30 days before expiry and remains until replacement. Images are private database records. Use fictional samples for demos. Set an appropriate retention policy and obtain authorization before storing real personnel documents.
- **Leaves** includes an approval timeline, monthly usage from linked attendance, balance history, and an admin availability estimate from the active roster and approved leave. Future approved leave can be cancelled on request. Approval restores the charged balance and removes only that leave's attendance.
- **Salary Management** saves drafts before issuing payslips. Payroll review compares finalized net pay against the previous month, lists drafts and shows salary revisions. A second salary administrator approves a regular admin's draft. A super admin may approve their own draft for another employee. Finalized amounts are immutable. Record an optional payment reference when marking a salary paid. The revision shortcut requires both salary and employee permissions.
- **Settings → Audit log** is for the super admin. Change history starts when this release is deployed. Older activity is not reconstructed. The dashboard refreshes on focus and periodically while visible.

Deploy the updated backend and install the locked dependencies, including Sharp and its platform binaries, before using the new portal controls. MongoDB must support transactions. No reseeding is needed. Audit and workflow history are included in the dashboard response, so large installations should paginate those queries before scaling.

### Team and request workflows

1. In Admin Settings, enter the company name and contact email for employee ID cards.
2. Use Employees to set department membership. In Teams & assets, assign an active reporting manager and optional daytime hours in IST. Clear both times to return to office hours. A manager assignment grants no administrative permissions.
3. Use Assign equipment to issue a tagged item. Mark it returned before issuing the same tag again.
4. Employees can download their own ID PDF and view their department, manager, hours and equipment under My Team.
5. Employees submit work from home, early checkout, equipment and profile correction requests under My Requests. Admins with Employees access reply in Request centre. Approval records a decision. Any required profile change or equipment issue is performed separately. Attendance continues to use actual timestamps.

Dashboards show counts from recorded data. Department results use current active staff and tasks due in the current month. Days worked include late and half days. Recorded hours exclude unfinished shifts. Dashboard, team, request and task pages refresh every 20 seconds while visible and on window focus. Other pages refresh every minute.

### Profile photo and employee ID
Employees can upload a photo from Dashboard, My Profile or My Team. Admins with Employees access can use Employees → View. Choose a single-frame JPEG or PNG up to 2 MiB, with both dimensions at least 400 px and at most 25 megapixels in total. Review the centre crop before saving. The same photo appears on the profile and ID card. A photo is required for full onboarding and ID download. Signing in and recording attendance remain available without one. Older accounts with unavailable photos should replace them in My Profile.
