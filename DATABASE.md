# MongoDB relationships

Mongoose models live in backend/src/models. All models have createdAt and updatedAt timestamps. ObjectId references use populate for display. Dates representing office days are validated ISO date strings. Event timestamps use BSON Date.

| Model | Relationship and integrity rules |
|---|---|
| User | Unique normalized email and sparse unique employeeId. Employee references one Department and one Designation. Includes `isSuperAdmin` (`Boolean`, default `false`) and `permissions` (`[String]` from the 9 RBAC module keys) for admin authorization. Historical employee fields are preserved when promoted so referenced records stay intact and demotion restores Employee access cleanly. Password hash and session are excluded from ordinary queries. |
| Department, Designation | Each name is unique within its collection. Both can have many employees. Even inactive employees prevent deletion. |
| Settings | Singleton with string id office. Holds schedule and atomic employee number sequence. |
| OTP | One record per User with HMAC digest, attempts and expiration. TTL index cleans up expired entries. Expiration is checked during verification. |
| Attendance | Many per User. Unique pair employee and date. Optional Leave reference, timestamps and correction reason (max 500 chars). |
| Leave | Many per User. Inclusive dates, duration (`1..366`), type, reason, decision and feedback (max 500 chars). |
| LeaveBalance | One per Employee. Default 12 casual, 8 sick and 15 paid days (capped at 365). Revision writes serialize overlapping applications. |
| Salary | Many per User. Unique pair employee and month. Name, employee ID, basic salary, adjustments and totals are historical snapshots. |
| Task | Many per assigned User with deadline, priority, status, description (max 2000 chars) and progress remarks (max 1000 chars). Embedded updates retain the last 20 notes and status changes for the current assignment with server-set author, portal, status and timestamp. Overdue is derived from the current business date. |
| Notification | Many per recipient User (message max 500 chars). Independent read flag for each recipient, supporting single read and read-all. |
| Holiday | Unique calendar date, shared by both roles. |
| Announcement | Company-wide title and message. Publishing creates notifications for active employees. |

Employee creation allocates the employee ID and creates a balance in one transaction. Mail delivery follows commit. If delivery fails, fix SMTP and request a new code for the saved email. Avoid creating a duplicate employee.

Approval conditionally changes a pending Leave, reduces the relevant balance and inserts linked Attendance days and a Notification in one transaction. Existing attendance conflicts roll back every change. A second decision cannot deduct days twice. Salary generation and task assignment similarly write their notifications in the same transaction.

Promoting an employee to Admin or revoking a regular Admin back to Employee runs in a transaction, clears the active `session` (requiring fresh login on the matching portal), and writes a Notification. Updating a regular Admin's `permissions` applies immediately on the next request without terminating their session.

Deactivation invalidates the session and preserves referenced records. Employee reports and department reports filter on joining date. Task reports filter by deadline, leave reports use interval overlap and salary reports use payroll month. Department filters use current employee assignments.

## Workflow records

| Model | Relationship and integrity |
|---|---|
| Review | Employee ref and optional leave ref. Unique sparse pendingKey prevents duplicate open requests. The attendance version is checked at decision time. |
| FileRecord | One private image per employee and category. The binary is excluded from ordinary reads. Replacement resets verification. |
| Contact | One emergency contact per employee. |
| StaffEvent | Employee and actor refs with timestamp, area, action and selected change details. No update or delete API. |
| SalaryDraft | Unique employee and month, preparedBy ref and proposed salary values. Removed on discard or atomic conversion into Salary. |
| Salary | Existing finalized history remains valid. New approvals store approvedBy and payments can carry a reference. |

### Workplace
- User.manager references another active staff User at assignment. A serialized manager update prevents reporting cycles. Department membership drives the employee directory. User.shiftStart and shiftEnd override office hours. Attendance.scheduledStart and scheduledEnd preserve the shift at check-in.
- StaffRequest.employee references User. The sparse unique openKey prevents duplicate pending requests per employee, type and date. Decisions and cancellations release the key.
- Asset.employee references User. Each issue creates a history row. Returning equipment sets returnedAt and releases the unique activeTag.
- Settings.company and contactEmail supply ID card branding. PDFs are produced on demand.

User.cardPhoto holds the centre-cropped 400 × 400 JPEG for ID generation. It is excluded from ordinary queries. User.image holds the ImageKit URL or a smaller inline thumbnail. New uploads replace both together. Existing ImageKit URLs remain usable for older cards.
