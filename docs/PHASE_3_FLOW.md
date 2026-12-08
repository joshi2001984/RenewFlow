# RenewFlow — Phase 3 Complete Architecture & Flow Guide

This document explains everything implemented in **Phase 3** (**Contracts Lifecycle, Business Calculations, PDF Documents, Comments, Version History, Audit Logs, and Live Dashboard Analytics**).

---

## 1. High-Level Flow

```
Authenticated User in Browser (:3000)
  │  (/dashboard, /contracts, /contracts/new, /contracts/[id], /contracts/[id]/edit, /vendors/[id])
  ▼
Frontend API Modules (contractApi.js, analyticsApi.js) -> api.js (credentials: "include")
  │
  ▼
Express Router (:5000/api/v1)
  ├─ authenticate + resolveOrganization + authorize(...)
  ├─ validate(...) (Zod schemas) + multer (PDF memory buffer <= 10 MB)
  ├─ Controllers -> Services
  │    ├─ contractLogic.js (annualizedAmount, cancellationDeadline, riskScore)
  │    ├─ storage.js (private local PDF storage with %PDF- magic-byte check)
  │    └─ auditService.js (AuditLog entries for every lifecycle change)
  └─ MongoDB (contracts, contractversions, documents, comments, auditlogs)
```

---

## 2. Where Every File Lives & What It Does

### Backend (`backend/src/`)

| Layer | File | Responsibility |
| :--- | :--- | :--- |
| **Storage** | `backend/src/config/storage.js` | Private disk storage under `backend/uploads/<organizationId>/`, validates `%PDF-` header bytes, prevents path traversal, streams/deletes PDFs. |
| **Business Logic** | `backend/src/utils/contractLogic.js` | Pure calculations: `calculateAnnualizedAmount`, `calculateCancellationDeadline`, `calculateRisk`, and `buildContractSnapshot`. |
| **Models** | `backend/src/models/Contract.js` | Main contract schema (`amount` in integer minor units, `annualizedAmount`, `cancellationDeadline`, `riskScore`, `riskLevel`, `riskReasons`, `version`). |
| **Models** | `backend/src/models/ContractVersion.js` | Immutable historical snapshots + `reason` on creation and key edits. |
| **Models** | `backend/src/models/Document.js` | PDF metadata (`storageKey`, `originalName`, `mimeType`, `size`, `uploadedBy`). |
| **Models** | `backend/src/models/Comment.js` | Internal discussion notes on contracts. |
| **Models** | `backend/src/models/AuditLog.js` | Chronological audit events (`actorId`, `action`, `entityType`, `entityId`, `before`, `after`). |
| **Validations** | `backend/src/validations/contractValidation.js` | Zod schemas for contract list filters/sort/pagination, create/update, bulk actions, CSV import, and comments. |
| **Services** | `backend/src/services/auditService.js` | `recordAuditLog` helper. |
| **Services** | `backend/src/services/contractService.js` | Verifies vendor/department/owner belong to `organizationId`; handles CRUD, duplicate draft, archive, delete-draft-only, bulk actions, CSV export/import, version history, and risk recalculation. |
| **Services** | `backend/src/services/documentService.js` | Upload, tenant-scoped download/preview stream, delete, and risk recalculation when documents change. |
| **Services** | `backend/src/services/commentService.js` | List and post internal comments + audit logging. |
| **Services** | `backend/src/services/analyticsService.js` | MongoDB aggregations for live dashboard KPIs, 6-month renewal forecast, category spend breakdown, upcoming renewals, and recent activity. |
| **Services** | `backend/src/services/vendorService.js` | Updated `getVendorById` to aggregate real linked contracts, annualized spend, and upcoming renewals. |
| **Controllers** | `backend/src/controllers/contractController.js`, `documentController.js`, `commentController.js`, `analyticsController.js` | Thin HTTP handlers. |
| **Routes** | `backend/src/routes/contractRoutes.js`, `documentRoutes.js`, `analyticsRoutes.js`, `index.js` | Wires `/contracts`, `/documents`, and `/analytics` under `/api/v1`. |

### Frontend (`frontend/src/`)

| Area | File | Responsibility |
| :--- | :--- | :--- |
| **Formatters** | `frontend/src/lib/formatters.js` | `formatMoney` (minor units → currency), `formatDate`/`formatDateTime` (renders UTC in workspace timezone), badge helpers. |
| **API Clients** | `frontend/src/lib/contractApi.js`, `analyticsApi.js` | Contract CRUD, CSV export/import, PDF upload/download/delete, comments, and analytics requests. |
| **Components** | `frontend/src/components/features/ContractForm.js` | Multi-section contract form with live annualized cost preview, cancellation deadline preview, optional PDF upload, Reset confirmation, and Change Reason on edit. |
| **Components** | `frontend/src/components/features/ImportContractsModal.js` | Client CSV parser + server preview/validation + commit workflow. |
| **Layout** | `frontend/src/components/layout/AppShell.js` | Enables the `/contracts` sidebar link. |
| **Pages** | `frontend/src/app/contracts/page.js` | Searchable, filterable, sortable table with pagination (`10/25/50`), bulk actions, Import/Export CSV, Duplicate, Archive, and Delete Draft. |
| **Pages** | `frontend/src/app/contracts/new/page.js` | Create Contract page (supports `?vendorId=...` preselection). |
| **Pages** | `frontend/src/app/contracts/[id]/page.js` | Tabbed detail page (**Overview**, **Renewal**, **Documents**, **Activity**, **Comments**). |
| **Pages** | `frontend/src/app/contracts/[id]/edit/page.js` | Prefilled Edit Contract page requiring change reason for key edits. |
| **Pages** | `frontend/src/app/dashboard/page.js` | Live MongoDB KPI cards, 6-month renewal forecast bar chart, category spend breakdown, upcoming renewals table, and recent activity feed. |
| **Pages** | `frontend/src/app/vendors/[id]/page.js` | Displays real related contracts, real annualized spend, and **+ Add Contract** preselected to that vendor. |

---

## 3. Core Business Logic Rules

1. **Integer Minor Units**: `amount` and `annualizedAmount` are stored as integer minor units (e.g., `$499.00` = `49900`, `₹1,500.00` = `150000`) to avoid floating-point rounding drift.
2. **Annualized Cost (`calculateAnnualizedAmount`)**:
   * `monthly` → `amount × 12`
   * `quarterly` → `amount × 4`
   * `yearly` → `amount`
   * `one_time` → `0` (excluded from recurring annual spend and reported separately in `oneTimeSpendTotal`).
3. **Cancellation Deadline (`calculateCancellationDeadline`)**:
   * Explicit UTC calendar-day rule: `cancellationDeadline = renewalDate - noticeDays`.
4. **Transparent Risk Score (`0–100` → `low | medium | high`)**:
   * `+40`: cancellation deadline passed while `autoRenew` is enabled
   * `+35`: cancellation deadline within 14 days (or `+20` if within 30 days)
   * `+20`: renewal date within 30 days
   * `+15`: no contract owner assigned
   * `+15`: no supporting PDF uploaded (automatically recalculated when PDFs are uploaded or removed)
   * `+15`: amount increased by >20% compared to previous edit
   * Mapped: `0–29` = `low`, `30–59` = `medium`, `60–100` = `high`.
5. **Versioning & Audit Trail**:
   * Editing important fields (`title`, `vendorId`, `amount`, `currency`, `billingFrequency`, `startDate`, `endDate`, `renewalDate`, `noticeDays`, `autoRenew`, `status`) requires a non-empty `reason` (`400` if omitted) and creates a new `ContractVersion` snapshot + `AuditLog`.
6. **Draft-Only Deletion**:
   * Only `draft` contracts can be deleted (`DELETE /contracts/:id`). Active contracts must be soft-archived (`PATCH /contracts/:id/archive`).
