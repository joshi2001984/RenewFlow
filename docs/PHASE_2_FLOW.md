# RenewFlow — Phase 2 Complete Architecture & Flow Guide

This document explains everything implemented in **Phase 2** (**Workspace Onboarding, Departments, and Vendor Management CRUD**)—including **which file handles what**, how multi-tenant isolation & role checks work, and the complete request flows.

---

## 1. High-Level Flow

```
Authenticated User in Browser (:3000)
  │  (/onboarding, /vendors, /vendors/[id], /dashboard)
  ▼
Frontend API Modules (organizationApi.js, vendorApi.js) -> api.js (credentials: "include")
  │
  ▼
Express Router (:5000/api/v1)
  ├─ authenticate (verifies renewflow_token cookie & active/verified User)
  ├─ resolveOrganization (attaches req.organizationId & req.role from Membership)
  ├─ authorize(...) (enforces Admin vs Admin/Finance vs all active members)
  ├─ validate(...) (Zod validation -> stores parsed query/params on req.validated)
  ├─ Controllers -> Services -> Mongoose Models (all queries scoped by organizationId)
  └─ MongoDB (organizations, departments, vendors)
```

---

## 2. File-by-File Map

### Backend (`backend/src/`)

| Layer | File | Responsibility |
| :--- | :--- | :--- |
| **Models** | `backend/src/models/Organization.js` | Added `onboardingCompleted` (`Boolean`, default `false`) alongside `name`, `industry`, `size`, `currency`, `timezone`, `settings`. |
| **Models** | `backend/src/models/Department.js` | Workspace departments (`organizationId`, `name`, `normalizedName`, `status`). Unique index on `(organizationId, normalizedName)`. |
| **Models** | `backend/src/models/Vendor.js` | Vendor directory (`organizationId`, `name`, `normalizedName`, `website`, `category`, `contact`, `notes`, `status`, `createdBy`, `updatedBy`). Unique index on `(organizationId, normalizedName)`. |
| **Middleware** | `backend/src/middleware/validate.js` | Updated for Express 5 compatibility so validated `query` and `params` are placed on `req.validated` without mutating Express 5's read-only `req.query` getter. |
| **Utils** | `backend/src/utils/queryUtils.js` | `escapeRegex` (safe search regex) and `escapeCsvCell` (safe CSV quoting + formula injection guard). |
| **Validations** | `backend/src/validations/commonValidation.js` | Shared 24-hex ObjectId validator (`idParamSchema`). |
| **Validations** | `backend/src/validations/organizationValidation.js` | `updateOrganizationSchema` (company name, industry, size, 3-letter ISO currency, timezone, `onboardingCompleted`, reminder settings). |
| **Validations** | `backend/src/validations/departmentValidation.js` | Schemas for listing, creating, and updating departments. |
| **Validations** | `backend/src/validations/vendorValidation.js` | Schemas for vendor search/filter/sort/pagination (`limit` max 50), creation, and updates (validates `http://`/`https://` website & contact email). |
| **Services** | `backend/src/services/organizationService.js` | `getCurrentOrganization` and `updateCurrentOrganization`. |
| **Services** | `backend/src/services/departmentService.js` | Tenant-scoped `listDepartments`, `createDepartment` (duplicate check → `409`), `updateDepartment`, `archiveDepartment` (soft archive). |
| **Services** | `backend/src/services/vendorService.js` | Tenant-scoped `listVendors`, `exportVendorsCsv`, `createVendor`, `getVendorById` (includes contract/spend summary shell for Phase 3), `updateVendor`, `archiveVendor`. |
| **Controllers** | `backend/src/controllers/organizationController.js` | HTTP handlers for `/organizations/current`. |
| **Controllers** | `backend/src/controllers/departmentController.js` | HTTP handlers for `/departments`. |
| **Controllers** | `backend/src/controllers/vendorController.js` | HTTP handlers for `/vendors` and CSV streaming download on `/vendors/export`. |
| **Routes** | `backend/src/routes/organizationRoutes.js` | `GET /current`, `PATCH /current` (`Admin` only). |
| **Routes** | `backend/src/routes/departmentRoutes.js` | `GET /`, `POST /` (`Admin`), `PATCH /:id` (`Admin`), `DELETE /:id` (`Admin`). |
| **Routes** | `backend/src/routes/vendorRoutes.js` | `GET /`, `GET /export`, `POST /` (`Admin \| Finance`), `GET /:id`, `PATCH /:id` (`Admin \| Finance`), `PATCH /:id/archive` (`Admin \| Finance`). |
| **Routes** | `backend/src/routes/index.js` | Mounts `/organizations`, `/departments`, and `/vendors` under `/api/v1`. |

### Frontend (`frontend/src/`)

| Area | File | Responsibility |
| :--- | :--- | :--- |
| **Hooks** | `frontend/src/lib/useAuthSession.js` | Shared session hook calling `GET /api/v1/me` and redirecting to `/login` on `401`/`403`. |
| **API Helpers** | `frontend/src/lib/organizationApi.js` | Workspace & department API calls. |
| **API Helpers** | `frontend/src/lib/vendorApi.js` | Vendor CRUD + authenticated CSV blob download (`downloadVendorsCsv`). |
| **Shared UI** | `frontend/src/components/shared/ConfirmDialog.js` | Reusable confirmation modal for archive/restore actions. |
| **Shared UI** | `frontend/src/components/shared/EmptyState.js` | Reusable empty state card. |
| **Feature UI** | `frontend/src/components/features/VendorFormModal.js` | Shared Create/Edit Vendor modal used on `/vendors` and `/vendors/[id]`. |
| **Layout** | `frontend/src/components/layout/AppShell.js` | Enables the `/vendors` sidebar route and highlights `/vendors/*`. |
| **Pages** | `frontend/src/app/verify-email/page.js` | Routes newly verified Admins with `onboardingCompleted: false` straight to `/onboarding`. |
| **Pages** | `frontend/src/app/onboarding/page.js` | 2-step Onboarding Wizard (Company/Currency/Timezone + Departments) with `Back`, `Continue`, `Skip`, and `Finish`. |
| **Pages** | `frontend/src/app/vendors/page.js` | Debounced server search, category/status filters, sorting, `10/25/50` pagination, Add/Edit modal, Archive/Restore, and Export CSV. |
| **Pages** | `frontend/src/app/vendors/[id]/page.js` | Vendor profile page showing contact info, notes, summary cards, Edit, and Archive/Restore. |
| **Pages** | `frontend/src/app/dashboard/page.js` | Updated with quick navigation buttons to `/onboarding` and `/vendors`. |

---

## 3. End-to-End Flows & RBAC Matrix

### Role Permissions Matrix

| Action | Admin | Finance | Employee |
| :--- | :---: | :---: | :---: |
| View workspace, departments, vendors, CSV export | Yes | Yes | Yes |
| Update workspace settings / onboarding | Yes | No (`403`) | No (`403`) |
| Create / edit / archive departments | Yes | No (`403`) | No (`403`) |
| Create / edit / archive / restore vendors | Yes | Yes | No (`403`) |

### Flow A: First-Time Onboarding (`/onboarding`)
1. After verifying their email on `/verify-email`, a new `Admin` with `onboardingCompleted === false` is redirected to `/onboarding`.
2. **Step 1 (Company & Regional)**: Edits company name, industry, size, currency (`USD`, `INR`, etc.), and timezone → calls `PATCH /api/v1/organizations/current`.
3. **Step 2 (Departments)**: Adds or removes workspace departments (`POST /api/v1/departments`, `DELETE /api/v1/departments/:id`).
4. **Finish or Skip**: Calls `PATCH /api/v1/organizations/current` with `{ onboardingCompleted: true }` and redirects to `/vendors` (or `/dashboard` on Skip).

### Flow B: Vendor Directory & Profile (`/vendors`, `/vendors/[id]`)
1. `/vendors` loads `GET /api/v1/vendors?status=active&page=1&limit=10`.
2. Typing in the search box waits `300ms` (debounce), resets `page` to `1`, and queries MongoDB safely via `escapeRegex`.
3. Clicking **+ Add Vendor** (visible only to `Admin` / `Finance`) opens `VendorFormModal`, validates fields on both client and server, prevents duplicate vendor names within the same workspace (`409`), and refreshes the table.
4. Clicking **Export CSV** calls `GET /api/v1/vendors/export` with current search/category/status/sort filters (exporting all matching rows, not just the visible page).
5. Clicking a vendor opens `/vendors/[id]` (`GET /api/v1/vendors/:id`), showing contact details, notes, and contract/spend summary placeholders ready for Phase 3.
6. Clicking **Archive** uses `ConfirmDialog` → `PATCH /api/v1/vendors/:id/archive` (soft-archive keeps historical references intact instead of deleting records).

---

## 4. Multi-Tenant Data Isolation Guarantee

* Every `Department` and `Vendor` query includes `organizationId: req.organizationId` (resolved from the authenticated user's active `Membership`, never from the request body).
* If User B (Workspace B) requests `GET /api/v1/vendors/:idOfWorkspaceA`, `Vendor.findOne({ _id, organizationId: orgB })` returns `null` → **`404 Not Found`** (preventing both unauthorized reads and ID inference across tenants).
