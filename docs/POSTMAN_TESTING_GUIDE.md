# RenewFlow — Complete Postman API Testing Guide (Phases 1, 2 & 3)

Base URL: `http://localhost:5000/api/v1`

> **Before starting:**
> 1. Make sure MongoDB is running and start the backend: `cd backend` → `npm run dev`.
> 2. Postman automatically stores the HTTP-only `renewflow_token` cookie after **Register Verify** or **Login** and sends it on all subsequent requests to `localhost:5000`.
> 3. You can also import [RenewFlow.postman_collection.json](../backend/postman/RenewFlow.postman_collection.json) directly into Postman.

---

## Stage 0 — Health Check

### 1. Check Server & MongoDB Connection
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/health`
* **Body:** None
* **Expected (`200 OK`):** `"status": "ok"`, `"database": "connected"`

---

## Phase 1 — Authentication, Email OTP & Session

### 2. Register Workspace & Admin User
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/auth/register`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "name": "Maya Patel",
  "email": "maya@acme.com",
  "company": "Acme Corp",
  "password": "Password123!",
  "confirmPassword": "Password123!"
}
```
* **Expected (`201 Created`):** Sends 6-digit verification OTP to email (or prints `[DEV EMAIL]` in backend terminal if SMTP is not set).

---

### 3. Verify Registration Email OTP *(Optional if logging in directly, activates verified flag + welcome/alert emails)*
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/auth/verify-email`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "email": "maya@acme.com",
  "otp": "123456"
}
```
* **Expected (`200 OK`):** Marks email verified, sends Welcome email + `PLATFORM_ALERT_EMAIL`, sets `renewflow_token` cookie.

---

### 4. Resend Verification Email OTP
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/auth/resend-verification-otp`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "email": "maya@acme.com"
}
```
* **Expected (`200 OK`):** Returns `{ expiresInSeconds: 600, expiresAt }` and sends a fresh OTP if account is still unverified.

---

### 5. Login (Direct Login with Email + Password)
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/auth/login`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "email": "maya@acme.com",
  "password": "Password123!",
  "rememberMe": true
}
```
* **Expected (`200 OK`):** Logs in directly and sets `renewflow_token` cookie.

---

### 6. Get Current Authenticated Session (`/me`)
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/me`
* **Body:** None
* **Expected (`200 OK`):** Returns `user`, `organization`, `role` (`"Admin"`), and `memberships` (`401` if logged out).

---

### 7. Forgot Password (Send 6-Digit Reset OTP)
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/auth/forgot-password`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "email": "maya@acme.com"
}
```
* **Expected (`200 OK`):** Sends 6-digit reset OTP valid for 10 minutes (`expiresInSeconds: 600`).

---

### 8. Reset Password with OTP
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/auth/reset-password`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "email": "maya@acme.com",
  "otp": "123456",
  "newPassword": "NewPassword123!",
  "confirmPassword": "NewPassword123!"
}
```
* **Expected (`200 OK`):** Updates password; test **#5 Login** again with `"NewPassword123!"`.

---

### 9. Logout
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/auth/logout`
* **Body:** None
* **Expected (`200 OK`):** Clears `renewflow_token` cookie. *(Call **#5 Login** again before testing Phase 2 & 3!)*

---

## Phase 2 — Workspace, Departments & Vendors

> **Prerequisite:** Be logged in via **#5 Login** as an `Admin`.

### 10. Get Current Workspace
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/organizations/current`
* **Body:** None
* **Expected (`200 OK`):** Workspace settings (`name`, `currency`, `timezone`, `onboardingCompleted`, `settings`).

---

### 11. Update Workspace Settings / Complete Onboarding (`Admin` only)
* **Method:** `PATCH`
* **URL:** `http://localhost:5000/api/v1/organizations/current`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "name": "Acme Corp",
  "industry": "SaaS",
  "size": "11-50",
  "currency": "INR",
  "timezone": "Asia/Kolkata",
  "onboardingCompleted": true
}
```
* **Expected (`200 OK`):** `403` if called by `Finance` or `Employee`.

---

### 12. Create Department (`Admin` only)
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/departments`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "name": "Engineering"
}
```
* **Expected (`201 Created`):** Copy `data.id` as `<DEPARTMENT_ID>`.

---

### 13. List Departments
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/departments?status=active`
* **Body:** None
* **Expected (`200 OK`):** Array of active departments in your workspace.

---

### 14. Update Department (`Admin` only)
* **Method:** `PATCH`
* **URL:** `http://localhost:5000/api/v1/departments/<DEPARTMENT_ID>`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "name": "Platform Engineering"
}
```
* **Expected (`200 OK`):** Updated department.

---

### 15. Archive Department (`Admin` only)
* **Method:** `DELETE`
* **URL:** `http://localhost:5000/api/v1/departments/<DEPARTMENT_ID>`
* **Body:** None
* **Expected (`200 OK`):** Soft-archives department (`status: "archived"`). *(Create another active department via #12 if you want an active `<DEPARTMENT_ID>` for Phase 3.)*

---

### 16. Create Vendor (`Admin` or `Finance`)
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/vendors`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "name": "Amazon Web Services",
  "category": "Cloud & Infrastructure",
  "website": "https://aws.amazon.com",
  "contact": {
    "name": "Alex Rivera",
    "email": "alex@aws-rep.example",
    "phone": "+1 555-0199"
  },
  "notes": "Primary cloud infrastructure"
}
```
* **Expected (`201 Created`):** Copy `data.id` as `<VENDOR_ID>`. (`409` on duplicate name in same workspace.)

---

### 17. List Vendors (Search, Filter, Sort, Pagination)
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/vendors?status=active&search=Amazon&sortBy=name&sortOrder=asc&page=1&limit=10`
* **Body:** None
* **Expected (`200 OK`):** Returns `items`, `pagination`, `categories`, and `counts`.

---

### 18. Get Vendor Details
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/vendors/<VENDOR_ID>`
* **Body:** None
* **Expected (`200 OK`):** Returns `vendor`, `summary`, and linked `contracts` (`404` if ID belongs to another organization).

---

### 19. Update Vendor (`Admin` or `Finance`)
* **Method:** `PATCH`
* **URL:** `http://localhost:5000/api/v1/vendors/<VENDOR_ID>`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "contact": {
    "phone": "+1 555-0200"
  },
  "notes": "Updated enterprise account rep"
}
```
* **Expected (`200 OK`):** Updated vendor.

---

### 20. Archive Vendor (`Admin` or `Finance`)
* **Method:** `PATCH`
* **URL:** `http://localhost:5000/api/v1/vendors/<VENDOR_ID>/archive`
* **Body:** None
* **Expected (`200 OK`):** Sets `status: "archived"`. *(To restore it before Phase 3, call **#19** with `{ "status": "active" }`.)*

---

### 21. Export Filtered Vendors CSV
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/vendors/export?status=all`
* **Body:** None
* **Expected (`200 OK`):** `text/csv` payload of all matching vendors.

---

## Phase 3 — Contracts, PDF Documents, Comments, History & Dashboard Analytics

> **Prerequisite:** Have an active `<VENDOR_ID>` (from **#16**) and optional `<DEPARTMENT_ID>` (from **#12**). Note: `amount` is in **integer minor units** (e.g., `49900` = `499.00`).

### 22. Get Contract Form Dropdown Options (`/meta`)
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/contracts/meta`
* **Body:** None
* **Expected (`200 OK`):** Active `vendors`, `departments`, and workspace `members` (`ownerId` options).

---

### 23. Create Contract
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/contracts`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "title": "AWS Production Enterprise",
  "vendorId": "<VENDOR_ID>",
  "departmentId": "<DEPARTMENT_ID>",
  "category": "Cloud & Infrastructure",
  "description": "Primary production AWS account commitment",
  "amount": 49900,
  "currency": "USD",
  "billingFrequency": "monthly",
  "paymentTerms": "Net 30",
  "startDate": "2026-01-01",
  "renewalDate": "2027-01-01",
  "noticeDays": 30,
  "autoRenew": true,
  "status": "active"
}
```
* **Expected (`201 Created`):** Calculates `annualizedAmount` (`598800`), `cancellationDeadline`, `riskScore`, `riskLevel`, and creates Version 1 + AuditLog. Copy `data.id` as `<CONTRACT_ID>`.

---

### 24. List Contracts (Search, Filter, Sort, Pagination)
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/contracts?status=active&sortBy=renewalDate&sortOrder=asc&page=1&limit=10`
* **Body:** None
* **Expected (`200 OK`):** Returns paginated `items`, `pagination`, `categories`, and `counts`. *(Supports `search`, `category`, `vendorId`, `departmentId`, `ownerId`, `riskLevel`, `renewalWindowDays`.)*

---

### 25. Get Contract Details
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/contracts/<CONTRACT_ID>`
* **Body:** None
* **Expected (`200 OK`):** Returns `contract`, `documents`, `commentsCount`, `versionsCount`.

---

### 26. Update Contract (`Admin` or `Finance` — requires `reason` for term/amount/date/status edits)
* **Method:** `PATCH`
* **URL:** `http://localhost:5000/api/v1/contracts/<CONTRACT_ID>`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "amount": 65000,
  "reason": "Added production GPU instances"
}
```
* **Expected (`200 OK`):** Increments `version` to `2`, recalculates `annualizedAmount` (`780000`) & `riskScore`, and saves a `ContractVersion` snapshot (`400` if `reason` is omitted).

---

### 27. Duplicate Contract as Draft
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/contracts/<CONTRACT_ID>/duplicate`
* **Body:** None
* **Expected (`201 Created`):** Creates `"Copy of ..."` with `status: "draft"`. Copy `data.id` as `<DRAFT_CONTRACT_ID>`.

---

### 28. Delete Draft Contract (`Admin` or `Finance` — drafts only)
* **Method:** `DELETE`
* **URL:** `http://localhost:5000/api/v1/contracts/<DRAFT_CONTRACT_ID>`
* **Body:** None
* **Expected (`200 OK`):** Deletes draft (`400` if you try to delete an `active` contract).

---

### 29. Bulk Action on Contracts (`Admin` or `Finance`)
* **Method:** `PATCH`
* **URL:** `http://localhost:5000/api/v1/contracts/bulk`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "ids": ["<CONTRACT_ID>"],
  "action": "change_department",
  "departmentId": "<DEPARTMENT_ID>"
}
```
*(Supported `action` values: `"assign_owner"`, `"change_department"`, `"archive"`.)*
* **Expected (`200 OK`):** `{ matchedCount, modifiedCount }`.

---

### 30. Get Contract Version History & Audit Trail
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/contracts/<CONTRACT_ID>/history`
* **Body:** None
* **Expected (`200 OK`):** Returns `versions` (with snapshots + reasons) and `auditLogs`.

---

### 31. Import Contracts CSV (Step 1: Preview & Validate, Step 2: Commit)
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/contracts/import`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "preview": true,
  "rows": [
    {
      "title": "Slack Business+",
      "vendor": "Amazon Web Services",
      "category": "SaaS & Productivity",
      "amount": 150000,
      "billingFrequency": "yearly",
      "startDate": "2026-01-01",
      "renewalDate": "2027-01-01",
      "noticeDays": 30,
      "status": "active"
    }
  ]
}
```
* **Expected (`200 OK`):** Validates rows (`errorCount: 0`). Change `"preview": false` and resend → `201 Created` (`createdCount: 1`).

---

### 32. Export Filtered Contracts CSV
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/contracts/export?status=active`
* **Body:** None
* **Expected (`200 OK`):** `text/csv` payload of all matching contracts.

---

### 33. Upload PDF Document to Contract
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/contracts/<CONTRACT_ID>/documents`
* **Body (`form-data`):**
  * Key: `file` (set type to **File**) → pick any `.pdf` file (max 10 MB)
* **Expected (`201 Created`):** Saves PDF, lowers contract risk score, returns `data.id`. Copy `data.id` as `<DOCUMENT_ID>`.

---

### 34. List Documents on a Contract
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/contracts/<CONTRACT_ID>/documents`
* **Body:** None
* **Expected (`200 OK`):** List of PDF metadata records.

---

### 35. Preview / Download PDF Document
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/documents/<DOCUMENT_ID>/download` *(add `?download=1` for attachment download)*
* **Body:** None
* **Expected (`200 OK`):** Streams `application/pdf` (`404` for other organizations).

---

### 36. Delete PDF Document
* **Method:** `DELETE`
* **URL:** `http://localhost:5000/api/v1/documents/<DOCUMENT_ID>`
* **Body:** None
* **Expected (`200 OK`):** Deletes file + metadata + recalculates risk score.

---

### 37. Post Comment on Contract
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/contracts/<CONTRACT_ID>/comments`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "body": "Finance reviewed pricing; renewal looks good."
}
```
* **Expected (`201 Created`):** Creates comment and writes `AuditLog`.

---

### 38. List Comments on Contract
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/contracts/<CONTRACT_ID>/comments`
* **Body:** None
* **Expected (`200 OK`):** Chronological discussion comments.

---

### 39. Archive Active Contract (`Admin` or `Finance`)
* **Method:** `PATCH`
* **URL:** `http://localhost:5000/api/v1/contracts/<CONTRACT_ID>/archive`
* **Body:** None
* **Expected (`200 OK`):** Sets `status: "archived"` and resets risk score to `0`.

---

### 40. Dashboard Analytics Summary
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/analytics/summary`
* **Body:** None
* **Expected (`200 OK`):** Live MongoDB `kpis`, `spendByCategory`, `renewalsByMonth`, `upcomingRenewals`, and `recentActivity`.


---

## Phase 4 — Renewal Center, Approvals, Notifications & Reminder Engine

### 41. List Renewal Center Items
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/renewals?windowDays=90`
* **Body:** None *(optional query params: `search`, `riskLevel`, `windowDays`, `decisionStatus`)*
* **Expected (`200 OK`):** Active/pending-renewal contracts with `daysRemaining`, `daysToCancel`, `riskLevel`, and `latestRequest`.

---

### 42. Submit (or Save Draft) Renewal / Cancellation Request
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/contracts/<CONTRACT_ID>/renewal-requests`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON` — Renew Example):**
```json
{
  "action": "submit",
  "decision": "renew",
  "proposedAmount": 70000,
  "proposedTermMonths": 12,
  "proposedBillingFrequency": "monthly",
  "reason": "Expanding production usage for next year",
  "notes": "Negotiated 1-year rate lock"
}
```
*(Or Cancel Example: `{ "action": "submit", "decision": "cancel", "intendedCancellationDate": "2026-12-15", "noticeConfirmed": true, "reason": "Consolidating vendors" }`.)*
* **Expected (`201 Created`):** Creates `pending` request and notifies approvers. Copy `data.id` as `<REQUEST_ID>`.

---

### 43. List Approval Requests
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/renewal-requests?status=pending&page=1&limit=20`
* **Body:** None *(tabs: `pending`, `approved`, `changes_requested`, `rejected`, `completed`, `all`)*
* **Expected (`200 OK`):** Paginated requests + `counts` per tab.

---

### 44. Get Approval Request Details
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/renewal-requests/<REQUEST_ID>`
* **Body:** None
* **Expected (`200 OK`):** Original vs. requested terms, `costDifference`, comments, and status.

---

### 45. Request Changes (`Admin` or `Finance`)
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/renewal-requests/<REQUEST_ID>/request-changes`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "comment": "Please attach updated vendor quote notes before approval."
}
```
* **Expected (`200 OK`):** Sets status to `changes_requested` and notifies requester.

---

### 46. Resubmit Request After Changes
* **Method:** `PATCH`
* **URL:** `http://localhost:5000/api/v1/renewal-requests/<REQUEST_ID>/resubmit`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "decision": "renew",
  "proposedAmount": 68000,
  "proposedTermMonths": 12,
  "proposedBillingFrequency": "monthly",
  "reason": "Updated quote with 3% discount",
  "notes": "Quote verified with sales rep"
}
```
* **Expected (`200 OK`):** Transitions back to `pending`.

---

### 47. Approve Request (`Admin` or `Finance`)
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/renewal-requests/<REQUEST_ID>/approve`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "comment": "Approved for next 12 months."
}
```
* **Expected (`200 OK`):** Sets status to `approved` (contract terms remain unchanged until **#49 Complete**).

---

### 48. Reject Request (`Admin` or `Finance` — alternative to Approve)
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/renewal-requests/<REQUEST_ID>/reject`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "reason": "Budget not approved for this renewal."
}
```
* **Expected (`200 OK`):** Sets status to `rejected` (rejected requests cannot be completed).

---

### 49. Complete & Apply Approved Request to Contract (`Admin` or `Finance`)
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/renewal-requests/<REQUEST_ID>/complete`
* **Body:** None
* **Expected (`200 OK`):** Applies approved renewal or cancellation to the `Contract`, increments `version`, and creates `ContractVersion` + `AuditLog`.

---

### 50. Trigger Reminder Worker Cycle Now (`Admin` only)
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/reminders/run`
* **Body:** None
* **Expected (`200 OK`):** Schedules & sends due deduplicated reminders (`scheduledCount`, `processedCount`, `sentCount`, `failedCount`).

---

### 51. List Reminder Jobs Log (`Admin` or `Finance`)
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/reminders/jobs`
* **Body:** None
* **Expected (`200 OK`):** Lists `ReminderJob` records (`pending`, `sent`, `failed`, `dedupeKey`).

---

### 52. List In-App Notifications
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/notifications?category=all&unreadOnly=false`
* **Body:** None
* **Expected (`200 OK`):** Returns `items`, `unreadCount`, and `pagination`. Copy `data.items[0].id` as `<NOTIFICATION_ID>`.

---

### 53. Mark One Notification Read
* **Method:** `PATCH`
* **URL:** `http://localhost:5000/api/v1/notifications/<NOTIFICATION_ID>/read`
* **Body:** None
* **Expected (`200 OK`):** Sets `readAt`.

---

### 54. Mark All Notifications Read
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/notifications/read-all`
* **Body:** None
* **Expected (`200 OK`):** Marks all unread notifications read.

---

### 55. Delete Notification from Inbox
* **Method:** `DELETE`
* **URL:** `http://localhost:5000/api/v1/notifications/<NOTIFICATION_ID>`
* **Body:** None
* **Expected (`200 OK`):** Removes notification from inbox.


---

## Phase 5 — Analytics, Team Invitations, Settings, Profile & Audit Logs

### 56. Spend Analytics Breakdown
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/analytics/spend` *(optional: `?startDate=2026-01-01&endDate=2027-12-31&departmentId=...&vendorId=...&category=...`)*
* **Expected (`200 OK`):** `totals`, `byCategory`, `byVendor`, `byDepartment`.

---

### 57. Renewal Forecast Analytics (12 Months & Risk)
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/analytics/renewals`
* **Expected (`200 OK`):** `byRiskLevel`, `forecast12Months`, and filtered `items`.

---

### 58. Export Filtered Analytics CSV
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/analytics/export`
* **Expected (`200 OK`):** `text/csv` of filtered contracts.

---

### 59. List Workspace Members & Pending Invitations
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/members`
* **Expected (`200 OK`):** `members`, `invitations` (for Admins), `departments`. Copy `data.members[0].id` as `<MEMBER_ID>`.

---

### 60. Invite Team Member (`Admin` only)
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/invitations`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "email": "finance.teammate@acme.com",
  "role": "Finance"
}
```
* **Expected (`201 Created`):** Returns `invitation` + `acceptUrl` (with `?token=...`).

---

### 61. Preview & Accept Invitation (Public)
* **Preview:** `GET http://localhost:5000/api/v1/invitations/preview?token=<INVITE_TOKEN>`
* **Accept:** `POST http://localhost:5000/api/v1/invitations/accept`
```json
{
  "token": "<INVITE_TOKEN>",
  "name": "Priya Finance",
  "password": "Password123!"
}
```
* **Expected (`200 OK`):** Creates `Membership`, marks invite accepted, and sets `renewflow_token` cookie.

---

### 62. Update Member Role / Department / Status (`Admin` only)
* **Method:** `PATCH`
* **URL:** `http://localhost:5000/api/v1/members/<MEMBER_ID>`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "role": "Finance",
  "status": "active"
}
```
* **Expected (`200 OK`):** Updates membership (`400` if attempting to demote/suspend the only active Admin).

---

### 63. Switch Active Workspace
* **Method:** `POST`
* **URL:** `http://localhost:5000/api/v1/auth/switch-organization`
* **Headers:** `Content-Type: application/json`
* **Body (`raw` → `JSON`):**
```json
{
  "organizationId": "<ORGANIZATION_ID>"
}
```
* **Expected (`200 OK`):** Re-issues `renewflow_token` cookie scoped to the selected workspace.

---

### 64. Update My Profile & Change Password
* **Profile:** `PATCH http://localhost:5000/api/v1/me/profile`
```json
{
  "name": "Maya Patel",
  "jobTitle": "VP of Procurement",
  "phone": "+1 555-0190"
}
```
* **Change Password:** `POST http://localhost:5000/api/v1/me/change-password`
```json
{
  "currentPassword": "Password123!",
  "newPassword": "NewPassword123!",
  "confirmPassword": "NewPassword123!"
}
```

---

### 65. Query Organization Audit Logs (`Admin` or `Finance`)
* **Method:** `GET`
* **URL:** `http://localhost:5000/api/v1/audit-logs?page=1&limit=20`
* **Expected (`200 OK`):** Paginated audit trail for the active organization.
