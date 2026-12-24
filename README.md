# Employee Management System (EMS)

TYBCA Semester 6 • Full Stack Development

Employee Management System (EMS) is a standalone MERN project for Admin and Employee accounts. The frontend uses React 19, Vite, Tailwind v4, Redux Toolkit, React Router, Axios, NProgress, Framer Motion, React Icons and Recharts. Express 5 and Mongoose handle the API. The project adapts Local-Vibe's folder conventions, theme slice, response utilities and service pattern.

[REST API](API.md) · [Database relationships](DATABASE.md) · [Test guide](TESTING.md)

## Run locally

Install Node.js 24 LTS with npm. Use MongoDB Atlas or MongoDB Community 8 with a replica set. Transactions protect employee creation, leave decisions and related records. Standalone MongoDB without a replica set cannot run these workflows.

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
| IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, IMAGEKIT_URL_ENDPOINT | ImageKit API credentials and URL endpoint for employee/profile photo uploads |

Passwords need at least eight characters, including a letter and number, with a maximum of 72 UTF-8 bytes. For local development without SMTP, the server prints activation and reset codes to its own terminal. Keep this terminal private. To deliver mail, configure both SMTP fields. For photo uploads, configure ImageKit and restart the backend. JPEG and PNG files up to 2 MiB are accepted.

Choose one seed on a fresh database. Seeds refuse an existing admin.

```sh
npm run demo
npm run dev
```

The demo requires development mode and a database ending in `_demo`. It inserts one admin, 15 fictional employees, five departments, five designations, attendance, balances, leave requests, six months of salaries, tasks, announcements, notifications and holidays. Use `npm run seed` instead for only the initial admin. Remove seed credentials from the environment after provisioning.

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

1. As Admin, create a department and designation, then add an employee. New accounts receive a six-digit activation code. Choose Activate account on the login screen to set the password and verify the email. Forgot password also requests a replacement code.
2. As Employee, check in, check out and inspect the monthly calendar. Request future leave. As Admin, approve it and verify both the balance and attendance.
3. Generate salary for an unused employee and month. Mark it paid, then download the PDF as Employee. Demo salaries already cover the last six months.
4. Assign a task and switch to the board. Update progress as Employee. Check notifications and export a filtered report as Admin.

## Project layout and decisions

- backend/server.js starts the API. src/app.js configures CORS, cookies, routes and errors. Routes apply permissions. Controllers extract and validate input. Services handle business rules and Mongoose operations.
- frontend/ owns the Employee Portal (port 3001) and admin/ owns the standalone Admin Console (port 3002). Each app's `src/api` owns HTTP requests and its shared refresh promise. Redux holds the current workspace and theme. Forms, filters and dialogs use component state. Only the theme is persisted in localStorage.
- The API returns a role-scoped workspace snapshot. The client refreshes after changes and every minute. Charts, search, sorting, pagination and report filters operate on this snapshot. This suits a classroom dataset. Larger deployments should move pagination and aggregation to the database.
- Business dates use Asia/Kolkata. Office defaults are 09:30–18:00, Sunday off. Late means after the configured start minute. Working less than half the scheduled shift gives Half Day. Corrections require a reason. Approved leave takes precedence over corrections.
- Leave counts inclusive calendar days, including holidays and weekly days off. Requests are limited to 366 days. Unpaid leave has no balance limit. Admins maintain balances manually. Balances do not renew automatically.
- Missing attendance is derived from the current calendar and active roster after joining. A person without a check-in on a working day counts as absent, including today. Stored attendance, leave and salary records survive deactivation. Changing office settings can change inferred past days.
- Payroll uses whole rupees. Gross equals basic plus allowances and bonus. Net equals gross less deductions. PDF slips display INR. No automatic tax, bank transfer or statutory processing is performed.

## Build and deployment

Run `npm run build` inside both `frontend/` and `admin/`. Serve each `dist/` on its own origin/subdomain (e.g. `app.yourdomain.com` and `admin.yourdomain.com`) with an SPA fallback to `index.html`. Set `VITE_API_BASE_URL` before building, without a trailing slash or `/api`. Run `npm start` inside `backend/`. Use HTTPS with the portals and API on the same site for Strict cookies. Set production mode, HTTPS origins, SMTP and ImageKit, use a separate database and keep secrets in server environment variables. Use a trusted reverse proxy with appropriate rate limiting if deploying behind one. The built-in authentication limiter is per process. Never enable demo seed or console codes in production.
