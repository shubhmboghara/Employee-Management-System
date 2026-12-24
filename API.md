# REST API

Base URL `http://localhost:7800/api`. JSON success responses include statusCode, success, message and data. Errors include statusCode, success and message. Creation returns 201, other successful requests 200. Invalid fields return 400, invalid sessions 401, forbidden operations 403, missing or inaccessible records 404, conflicts 409 and throttling 429.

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

Codes expire after ten minutes and permit five attempts. Authentication permits 60 requests per IP per ten minutes, with six code requests per IP in the same period.

## People and records

Paths below start at /api. The id parameter is a MongoDB ObjectId. Both means signed-in Admin or Employee. Employee reads and updates use the authenticated identity.

| Method and path | Access | Body or result |
|---|---|---|
| GET /dashboard | Both | Scoped user, settings, today, notices, notifications, attendance, balances, leaves, salary and tasks. Admin also receives directories |
| GET /employees | Admin | Employee directory with populated department and designation |
| POST /employees | Admin | name, email, phone, department, designation, joiningDate, basicSalary. Optional gender, birthDate, employmentType, address, city, state, pin |
| PATCH /employees/:id | Admin | Employee fields or active boolean. A new email requires verification |
| PATCH /profile | Both | Own phone, gender, birthDate, address, city, state, pin |
| POST /profile/photo | Both | Multipart field photo |
| POST /employees/:id/photo | Admin | Multipart field photo |
| GET, POST /departments or /designations | Admin | List or create with name |
| PATCH, DELETE /departments/:id or /designations/:id | Admin | Rename with name or delete if unused |
| GET /attendance, /leaves, /balances, /salary, /tasks | Both | Persisted records with employee summary, scoped by role |
| POST /attendance/check-in or /attendance/check-out | Employee | Empty object, server timestamp |
| POST /attendance | Admin | Upsert correction with employee, date, reason, status and startTime/endTime for a worked day |
| POST /leaves | Employee | type, start, end, reason |
| PATCH /leaves/:id | Both | Employee sets Cancelled. Admin sets Approved or Rejected using status. Rejected requires feedback |
| PATCH /balances/:id | Admin | Employee id in path. casual, sick, paid remaining days |
| POST /salary | Admin | employee, month, allowances, bonus, deductions |
| PATCH /salary/:id | Admin | Empty object marks paid |
| GET /salary/:id/slip | Both | Base64 PDF in data, ownership checked |
| POST /tasks | Admin | employee, title, description, priority, deadline |
| PATCH /tasks/:id | Both | Admin can edit assignment and fields. Employee can change status and remarks |
| DELETE /tasks/:id | Admin | Delete task |
| GET /announcements or /holidays | Both | Published notices or calendar |
| POST /announcements or /holidays | Admin | title with message for announcements or date for holidays |
| PATCH, DELETE /announcements/:id or /holidays/:id | Admin | Edit fields or remove |
| GET /notifications | Both | Own notifications |
| PATCH /notifications/:id | Both | Mark own notification read |
| GET /reports | Admin | Report source data. UI applies date, employee, department and text filters |
| PATCH /settings | Admin | startTime, endTime, weeklyOff such as "0,6" |

Dates use YYYY-MM-DD. Months use YYYY-MM. Office times use HH:mm in IST. See the model definitions for allowed status values.

Example login from a terminal with credentials entered locally.

```sh
curl -i http://localhost:7800/api/auth/login \
  -H 'Content-Type: application/json' -H 'X-EMS: 1' \
  -d '{"email":"admin@example.test","password":"replace-with-your-password"}'
```

Keep the returned tokens private. For example, store the access token temporarily in a shell variable and run `curl -H "Authorization: Bearer $TOKEN" http://localhost:7800/api/dashboard`.
