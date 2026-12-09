# RenewFlow — Phase 4 Complete Architecture & Flow Guide

This document explains everything implemented in **Phase 4** (**Renewal Center, Approval State Machine, Deduplicated Reminder Engine, and In-App/Email Notifications**).

---

## 1. High-Level Flow

```
Renewal Monitoring & Decision Flow
  Contract (renewalDate / cancellationDeadline)
    ├─ Scheduled Reminder Worker (jobs/reminderWorker.js -> reminderService.js)
    │    └─ Deterministic dedupeKey -> ReminderJob -> Notification + Email (no duplicates)
    ├─ Renewal Center (/renewals -> List / Calendar / Risk views)
    └─ Start Review (/renewals/[contractId]/review)
         └─ RenewalRequest State Machine:
              draft -> pending -> approved -> completed (ONLY here does Contract update!)
                           ├─> rejected (cannot be completed)
                           └─> changes_requested -> resubmitted -> pending
```

---

## 2. Where Every File Lives & What It Does

### Backend (`backend/src/`)

| Layer | File | Responsibility |
| :--- | :--- | :--- |
| **Models** | `backend/src/models/RenewalRequest.js` | Stores `decision` (`renew \| cancel`), original term snapshots, `proposedAmount`, `proposedTermMonths`, `intendedCancellationDate`, `noticeConfirmed`, `status`, `approverId`, `decisionComment`, `comments`, `completedBy`, `completedAt`. |
| **Models** | `backend/src/models/Notification.js` | User inbox (`type`, `category`, `title`, `message`, `relatedType`, `relatedId`, `deepLink`, `readAt`, partial unique `dedupeKey`). |
| **Models** | `backend/src/models/ReminderJob.js` | Persistent reminder queue (`reminderType`, `targetDate`, `scheduledFor`, `status`, `attempts`, `lastError`, unique `dedupeKey`). |
| **Utils** | `backend/src/utils/contractLogic.js` | Added `addMonthsUTC` for month-end-safe UTC renewal date advancement. |
| **Templates** | `backend/src/utils/emailTemplates.js` | Added `buildRenewalReminderEmail` with RenewFlow inline logo and deadline summary. |
| **Validations** | `backend/src/validations/renewalValidation.js` | Zod schemas for `/renewals` filters, draft/submit decision rules, approve/reject/request-changes, and approval tabs. |
| **Validations** | `backend/src/validations/notificationValidation.js` | Zod schema for notification category/unread filtering & pagination. |
| **Services** | `backend/src/services/notificationService.js` | Idempotent `createNotification` (ignores `11000` on `dedupeKey`), `listNotifications`, `markNotificationRead`, `markAllNotificationsRead`, `deleteNotification`. |
| **Services** | `backend/src/services/renewalService.js` | `listRenewals`, `createOrSubmitRenewalRequest`, `listApprovalRequests`, `approveRequest`, `rejectRequest`, `requestChanges`, `resubmitRequest`, and `completeRequest`. |
| **Services** | `backend/src/services/reminderService.js` | `scheduleDueReminders`, `processDueReminders` (with up to 3 retry attempts), `runReminderCycle`, `listReminderJobs`. |
| **Worker** | `backend/src/jobs/reminderWorker.js` | Periodic 15-minute background worker started/stopped gracefully in `server.js` (disabled when `DISABLE_REMINDER_WORKER=true`). |
| **Controllers** | `backend/src/controllers/renewalController.js`, `notificationController.js`, `reminderController.js` | Thin HTTP handlers. |
| **Routes** | `backend/src/routes/renewalRoutes.js`, `renewalRequestRoutes.js`, `notificationRoutes.js`, `reminderRoutes.js`, `contractRoutes.js`, `index.js` | Mounts `/renewals`, `/renewal-requests`, `/notifications`, `/reminders`, and `POST /contracts/:id/renewal-requests`. |

### Frontend (`frontend/src/`)

| Area | File | Responsibility |
| :--- | :--- | :--- |
| **API Clients** | `frontend/src/lib/renewalApi.js`, `notificationApi.js` | Typed clients for Renewal Center, Approvals, Notifications, and Reminder Jobs. |
| **Layout** | `frontend/src/components/layout/AppShell.js` | Activates `/renewals`, `/approvals`, and `/notifications` links + live unread Inbox Bell badge in top header. |
| **Pages** | `frontend/src/app/renewals/page.js` | **List**, **Calendar** (with detail drawer), and **Risk** views + filters. |
| **Pages** | `frontend/src/app/renewals/[contractId]/review/page.js` | Renew vs. Cancel decision form, live cost difference preview, Save Draft / Submit / Resubmit. |
| **Pages** | `frontend/src/app/approvals/page.js` | Status tabs, Original vs. Requested comparison, Approve / Request Changes / Reject / Complete & Apply actions. |
| **Pages** | `frontend/src/app/notifications/page.js` | Category tabs (`All`, `Unread`, `Renewals`, `Approvals`, `Contracts`), Mark Read / Mark All Read / Delete / Deep Link, plus Admin Reminder Check & Jobs Log. |
| **Pages** | `frontend/src/app/contracts/[id]/page.js` | Added **Start Renewal Review** button in contract header. |

---

## 3. State Machine & Deduplication Guarantees

1. **Submitting or approving does NOT mutate the contract**:
   * `POST /contracts/:id/renewal-requests` creates a `RenewalRequest` (`draft` or `pending`).
   * `POST /renewal-requests/:id/approve` sets `status: "approved"` and records `approverId` + `approvedAt`.
   * Only `POST /renewal-requests/:id/complete` (`Admin` / `Finance`, only when `status === "approved"`) updates `Contract.amount`, `renewalDate`, `cancellationDeadline`, `status`, increments `version`, and saves a `ContractVersion` + `AuditLog`.
   * Rejected requests **cannot** be completed (`400`).
2. **Reminder Deduplication**:
   * `ReminderJob.dedupeKey` (`<contractId>:<reminderType>:<YYYY-MM-DD>[:daysBefore]`) has a **unique MongoDB index**.
   * Running the worker multiple times never creates duplicate `ReminderJob` records or duplicate `Notification` entries (`notif:<dedupeKey>`).
3. **Failure & Retry Handling**:
   * If email sending fails on a `ReminderJob`, `status` becomes `"failed"` with `attempts += 1` and `lastError` saved; subsequent cycles automatically retry jobs with `attempts < 3`.
