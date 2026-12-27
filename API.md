# REST API

Base URL `http://localhost:7800/api` locally, or `https://ems-backend-nsna.onrender.com/api` in production (proxied via `/api/*` on both Vercel frontends). JSON success responses include statusCode, success, message and data. Errors include statusCode, success and message. Creation returns 201, other successful requests 200. Invalid fields return 400, invalid sessions 401, forbidden operations 403, missing or inaccessible records 404, conflicts 409 and throttling 429.

Send `X-EMS: 1` on every mutation. Browser clients must use an allowed Origin and include credentials. Send `Authorization: Bearer <accessToken>` on protected requests. The refresh JWT is an HttpOnly SameSite=Strict cookie scoped to /api/auth, Secure in production. The access token lasts 15 minutes. Refresh rotates the session and cookie for seven days. Only one session per account is active. Refresh and login return user and accessToken. Public registration is unavailable.

## Authentication under /auth

| Method and path | Access | Body |
|---|---|---|
| POST /login | Public | email, password (legacy shared login) |
| POST /admin/login | Public | email, password. Admin only (`403` otherwise); sets `adminRefreshToken` |
| POST /admin/refresh-token | `adminRefreshToken` cookie | Empty object. Admin only |
| POST /admin/logout | Signed in (Admin) | Empty object. Clears `adminRefreshToken` |
| POST /employee/login | Public | email, password. Employee only (`403` otherwise); sets `refreshToken` |
| POST /employee/refresh-token | `refreshToken` cookie | Empty object. Employee only |
| POST /employee/logout | Signed in (Employee) | Empty object. Clears `refreshToken` |
| POST /forgot-password | Public | email. Sends a new activation or reset OTP for active accounts |
| POST /reset-password | Public with OTP | email, otp, password. Verifies email, sets password and revokes session |
| POST /refresh-token | Refresh cookie | Empty object |
| POST /change-password | Signed in | currentPassword, password |
| POST /logout | Signed in | Empty object |

Codes expire after ten minutes and permit five attempts (compared with `crypto.timingSafeEqual`). Authentication permits 60 requests per IP per ten minutes, with 6 forgot-password requests and 12 reset-password attempts per IP in the same period.

## RBAC module permissions

Regular Admin accounts (`role: "Admin"`, `isSuperAdmin: false`) require the matching module key in `user.permissions`. Super Admins (`isSuperAdmin: true`) bypass all permission checks. Keys: `employees`, `directory`, `attendance`, `leaves`, `salary`, `tasks`, `notices`, `reports`, `settings`.

## People and records

Paths below start at /api. The id parameter is a MongoDB ObjectId. Both means signed-in Admin or Employee. Employee reads and updates use the authenticated identity.

| Method and path | Access | Body or result |
|---|---|---|
| GET /dashboard | Both | Role- and permission-scoped user, settings, today, notices, notifications, attendance, balances, leaves, salary and tasks. Admins receive full employee docs only with `employees` permission (summary fields otherwise); Super Admins also receive `admins` |
| GET /admins | Super Admin | All admin accounts with role flag and `permissions` |
| PATCH /employees/:id/promote | Super Admin | Optional comma-separated `permissions` (defaults to all except `settings`). Promotes active, verified Employee to Admin, revokes session and sends notification |
| PATCH /admins/:id/permissions | Super Admin | Required comma-separated `permissions` (`""` clears all). Updates a regular Admin immediately (cannot edit Super Admin) |
| PATCH /admins/:id/demote | Super Admin | Empty object. Revokes regular Admin back to Employee (requires existing employee record), clears `permissions`, revokes session and sends notification |
| GET /employees | Admin (`employees`) | Employee directory with populated department and designation |
| POST /employees | Admin (`employees`) | name, email, department, designation, joiningDate, basicSalary. Optional phone, gender, birthDate, employmentType, address, city, state, pin. Returns `inviteSent: false` + warning instead of `503` if only SMTP fails |
| PATCH /employees/:id | Admin (`employees`) | Employee fields or active boolean. A new email requires verification |
| POST /employees/:id/invite | Admin (`employees`) | Empty object. Resends activation OTP for an active, unverified employee (`409` if already verified) |
| PATCH /profile | Both | Own phone, gender, birthDate, address, city, state, pin (empty strings clear optional fields) |
| POST /profile/photo | Both | Multipart field photo (JPEG/PNG up to 2 MiB, minimum 400 × 400, maximum 25 MP) |
| POST /employees/:id/photo | Admin (`employees`) | Multipart field photo |
| GET /departments or /designations | Admin (`directory`, `employees`, `attendance`, or `reports`) | List sorted by name |
| POST, PATCH, DELETE /departments or /designations | Admin (`directory`) | Create/rename with name or delete if unused |
| GET /attendance, /leaves, /balances, /salary, /tasks | Both | Persisted records with employee summary, scoped by role/permission (`reports` also grants read on non-balance records) |
| POST /attendance/check-in or /attendance/check-out | Employee | Empty object, server timestamp (checkout works across midnight up to 24h) |
| POST /attendance | Admin (`attendance`) | Upsert correction with employee, date, reason, status and startTime/endTime for a worked day |
| POST /leaves | Employee | type, start, end, reason, optional expectedDays (409 on mismatch). The server calculates days using the office policy. |
| PATCH /leaves/:id | Both | Employee sets Cancelled. Admin (`leaves`) sets Approved or Rejected using status. Rejected requires feedback |
| PATCH /balances/:id | Admin (`leaves`) | Employee id in path. casual, sick, paid remaining days (`0..365`) |
| POST /drafts or /salary | Admin (`salary`) | Creates a private payroll draft using employee, month, allowances, bonus, deductions (validated finite integers `0..1e9`) |
| PATCH /salary/:id | Admin (`salary`) | Optional reference (max 100 characters) marks paid (`409` if already paid) |
| GET /salary/:id/slip | Both (`salary` or `reports` for Admin) | Base64 PDF in data, ownership checked |
| POST /tasks | Admin (`tasks`) | employee, title, description, priority, deadline |
| PATCH /tasks/:id | Both | Admin (`tasks`) can edit assignment and fields. Employee can change status and remarks. Send a new remark to append an update or omit remarks for a status-only change. Admin feedback triggers an employee notification. Reassignment clears the previous assignment’s log. |
| DELETE /tasks/:id | Admin (`tasks`) | Delete task |
| GET /announcements or /holidays | Both | Published notices or calendar |
| POST, PATCH, DELETE /announcements or /holidays | Admin (`notices`) | Create/edit with title and message/date, or remove |
| GET /notifications | Both | Own notifications |
| PATCH /notifications/read-all | Both | Marks all own unread notifications as read |
| PATCH /notifications/:id | Both | Mark own notification read |
| GET /reports | Admin (`reports`) | Report source data (queried directly without full dashboard load). UI applies date, employee, department and text filters |
| PATCH /settings | Admin (`settings`) | startTime, endTime, optional leavePolicy (`Calendar days` or `Working days`), weeklyOff (1–6 unique digits `0–6`, e.g., `"0,6"`) |

Dates use YYYY-MM-DD. Months use YYYY-MM. Office times use HH:mm in IST. See the model definitions for allowed status values.

## Automated email notifications (Nodemailer)

When `SMTP_URL` and `MAIL_FROM` are set, endpoints automatically send branded HTML + plain-text emails via `backend/src/services/mail.service.js` after database transactions commit (in `development` without `SMTP_URL`, plain text logs to the backend terminal). Only OTP flows use strict mode (`503` on SMTP failure; employee invite returns `inviteSent: false` + warning).

- **Auth & security**: Activation / reset OTP (`POST /employees`, `POST /employees/:id/invite`, `POST /auth/forgot-password`), account activated / password reset (`POST /auth/reset-password`), password changed (`POST /auth/change-password`).
- **Employees & RBAC**: Email-change warning to old address + new OTP, deactivate / reactivate, employment detail updates (`basicSalary`, `department`, `designation`, `employmentType`), promote to Admin, permissions updated, Admin access revoked.
- **Attendance & leaves**: Attendance correction (`POST /attendance`), leave request to `leaves` admins (`POST /leaves`), leave Approved / Rejected (with feedback) to employee & Cancelled to `leaves` admins (`PATCH /leaves/:id`), leave balance updates (`PATCH /balances/:id`).
- **Payroll**: Salary slip ready + PDF attachment (`POST /salary`), salary paid + paid PDF receipt (`PATCH /salary/:id`).
- **Tasks**: Assign, reassign (new & previous assignee), admin edit including status changes, employee Completed (to `tasks` admins), delete of non-completed task.
- **Broadcasts (BCC batches of 50)**: Announcements (`POST /announcements`), holidays add/update/cancel (`POST`, `PATCH`, `DELETE /holidays`), office schedule changes (`PATCH /settings`).

Example login from a terminal with credentials entered locally.

```sh
curl -i http://localhost:7800/api/auth/login \
  -H 'Content-Type: application/json' -H 'X-EMS: 1' \
  -d '{"email":"admin@example.test","password":"replace-with-your-password"}'
```

Keep the returned tokens private. For example, store the access token temporarily in a shell variable and run `curl -H "Authorization: Bearer $TOKEN" http://localhost:7800/api/dashboard`.

## Workflow endpoints

All paths below use the existing /api prefix, bearer session and mutation header. GET /dashboard includes scoped reviews, document metadata, contacts, history and reminders. HR receives staff, leave managers receive team data and payroll managers receive drafts. Only the super admin receives the complete audit trail.

| Endpoint | Access | Request and behavior |
|---|---|---|
| PATCH /contact | Employee portal | name, relationship, phone. Saves the caller's emergency contact. |
| POST /documents | Employee portal | Multipart document (JPEG or PNG, 2 MiB and 16 megapixels maximum), category (Identity, Education, Employment), optional expiry (YYYY-MM-DD). Re-encodes to JPEG, maximum 2400px per side. |
| GET /documents/:id | Owner or employees admin | Base64 JPEG image and version for the reviewed upload. No public file URL. |
| PATCH /documents/:id | employees admin | version from preview, status Verified or Rejected and rejection feedback. Cannot review own file. |
| POST /reviews | Employee portal | reason and either date, startTime, endTime (HH:mm IST) or leave (approved future leave ID). |
| PATCH /reviews/:id | attendance or leaves admin according to request | status Approved or Rejected, feedback required for rejection. No self-review. |
| PATCH /drafts/:id | salary admin | decision Approve or Discard. Approval creates the finalized salary with the draft ID and issues a notification. A salary revision can invalidate a draft. |

### Workplace endpoints · API 1.3.0

All routes use the existing authenticated /api prefix. Changes require the X-EMS header.

| Method and path | Access | Input or result |
|---|---|---|
| GET /dashboard | Both | Employee team, manager and own requests/assets. Admin request and asset lists require employees permission. |
| PATCH /company | settings | company, contactEmail |
| PATCH /assignments/:id | employees | Replace manager, shiftStart and shiftEnd. Empty values clear overrides. |
| GET /id-card | Employee portal | Base64 PDF with employee photo. Returns 409 if missing or unavailable |
| POST /requests | Employee portal | kind, date (YYYY-MM-DD), reason |
| PATCH /requests/:id | Owner or employees permission | Owner may submit Cancelled. Reviewer sends Approved or Rejected with response. |
| POST /assets | employees | employee, name, tag |
| PATCH /assets/:id | employees | Mark returned once, empty JSON body |
