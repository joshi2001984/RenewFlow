# RenewFlow

Multi-tenant contract and subscription renewal management SaaS built with **Next.js (App Router)**, **Node.js + Express**, and **MongoDB (Mongoose)**.

---

## Core Capabilities
* **Multi-Tenant Workspaces & RBAC**: Strict `organizationId` isolation via `Membership` (`Admin`, `Finance`, `Employee`), multi-workspace switching, and single-use expiring team invitations (`/team`, `/accept-invite`).
* **Auth & Email Security**: HTTP-only JWT cookies, registration email OTP verification, branded HTML emails with embedded logo (`cid:renewflow-logo`), 10-minute OTP countdowns, forgot/reset password, and optional `PLATFORM_ALERT_EMAIL` alerts.
* **Vendors & Departments**: Workspace onboarding (`/onboarding`), departments CRUD, searchable/filterable vendor directory (`/vendors`, `/vendors/[id]`), soft archiving, and CSV export.
* **Contracts Lifecycle**: Integer minor-unit currency handling, annualized spend (`Monthly × 12`, `Quarterly × 4`, `Yearly × 1`, `One-time` separate), UTC cancellation deadline calculation (`renewalDate - noticeDays`), transparent 0–100 risk scoring, private PDF upload/preview/download, internal comments, immutable `ContractVersion` snapshots, `AuditLog` tracking, and CSV import/export.
* **Renewal Center & Approval State Machine**: List, Calendar, and Risk views (`/renewals`), Renew/Cancel review form (`/renewals/[contractId]/review`), and explicit `pending → approved → completed` (plus `rejected` / `changes_requested → resubmitted`) workflow (`/approvals`).
* **Deduplicated Reminder Engine & Notifications**: Periodic worker + persistent `ReminderJob` (`dedupeKey` unique index) with retry tracking, email delivery, and categorized in-app inbox (`/notifications`).
* **Analytics, Settings & Profile**: Filterable spend & 12-month renewal forecast (`/analytics`), filtered CSV export, tabbed workspace settings & audit viewer (`/settings`), and user profile/password management (`/profile`).

---

## Architecture

```text
Browser (Next.js App Router, Tailwind CSS — :3000)
  │  HTTP + JSON / FormData + HTTP-only cookie (credentials: "include")
  ▼
Express 5 REST API (:5000/api/v1)
  ├─ Middleware: helmet, cors, rate-limit, Zod validate, authenticate, resolveOrganization, authorize
  ├─ Controllers -> Services -> Mongoose Models
  ├─ Business logic: contractLogic.js (dates, annualized spend, risk score)
  ├─ Storage adapter: backend/src/config/storage.js (private PDFs)
  ├─ Background worker: backend/src/jobs/reminderWorker.js
  └─ Email: Nodemailer SMTP + branded templates (backend/src/utils/emailTemplates.js)
  ▼
MongoDB
```

---

## Repository Structure

```text
renewflow/
├── frontend/
│   └── src/
│       ├── app/          (/, /register, /verify-email, /login, /forgot-password, /reset-password,
│       │                  /onboarding, /dashboard, /vendors, /vendors/[id], /contracts,
│       │                  /contracts/new, /contracts/[id], /contracts/[id]/edit, /renewals,
│       │                  /renewals/[contractId]/review, /approvals, /analytics,
│       │                  /notifications, /team, /accept-invite, /settings, /profile)
│       ├── components/   (layout/AppShell, ui/PasswordInput, shared/*, features/*)
│       └── lib/          (api client, authApi, organizationApi, vendorApi, contractApi,
│                          renewalApi, notificationApi, analyticsApi, teamApi, formatters)
├── backend/
│   ├── src/
│   │   ├── assets/       (renewflow-logo.png)
│   │   ├── config/       (db, email, env, storage)
│   │   ├── models/       (User, Organization, Membership, Otp, Department, Vendor, Contract,
│   │   │                  ContractVersion, Document, Comment, AuditLog, RenewalRequest,
│   │   │                  Notification, ReminderJob, Invitation)
│   │   ├── validations/  (Zod schemas)
│   │   ├── services/     (Business logic & MongoDB queries)
│   │   ├── controllers/  (Thin HTTP handlers)
│   │   ├── routes/       (Express /api/v1 routers)
│   │   ├── middleware/   (auth, validate, errorHandler)
│   │   ├── jobs/         (reminderWorker)
│   │   └── scripts/      (seedDemo)
│   └── postman/          (RenewFlow.postman_collection.json)
└── docs/                 (PHASE_1_FLOW.md .. PHASE_5_FLOW.md, POSTMAN_TESTING_GUIDE.md)
```

---

## Local Setup & Running

### 1. Prerequisites
* Node.js 18+ (or 20/22 LTS)
* MongoDB running locally (or a MongoDB Atlas URI)

### 2. Backend Setup
```powershell
cd backend
npm install
copy .env.example .env
```
Update `backend/.env` with your `MONGODB_URI`, a strong `JWT_SECRET`, and optional SMTP credentials (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`) + `PLATFORM_ALERT_EMAIL`. *(In `development` without SMTP credentials, emails log cleanly to the backend console.)*

Start the backend:
```powershell
npm run dev
```

### 3. Frontend Setup
```powershell
cd frontend
npm install
copy .env.example .env.local
npm run dev
```
Open `http://localhost:3000`.

### 4. Optional: Seed Fictional Demo Data
```powershell
cd backend
npm run seed
```
Creates the fictional **Northstar Demo Corp** workspace with sample departments, vendors, contracts, and a pending renewal request:
* **Admin**: `demo.admin@northstar.example` / `DemoPass123!`
* **Finance**: `demo.finance@northstar.example` / `DemoPass123!`
* **Employee**: `demo.employee@northstar.example` / `DemoPass123!`

---

## API & Phase Documentation
* [Postman Testing Guide (All Endpoints)](docs/POSTMAN_TESTING_GUIDE.md)
* [Phase 1 — Auth, OTP & Multi-Tenancy](docs/PHASE_1_FLOW.md)
* [Phase 2 — Onboarding, Departments & Vendors](docs/PHASE_2_FLOW.md)
* [Phase 3 — Contracts, Documents & Live Dashboard](docs/PHASE_3_FLOW.md)
* [Phase 4 — Renewals, Approvals, Reminders & Notifications](docs/PHASE_4_FLOW.md)
* [Phase 5 — Analytics, Team Invitations, Settings & Profile](docs/PHASE_5_FLOW.md)
