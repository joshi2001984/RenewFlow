# RenewFlow — Phase 5 Complete Architecture & Flow Guide

This document covers **Phase 5** (**Full Analytics & CSV Export, Team Invitations & Role Management, Workspace Switcher, Workspace Settings & Audit Viewer, User Profile, and Demo Seed/README**).

---

## 1. Where Every File Lives & What It Does

### Backend (`backend/src/`)

| Layer | File | Responsibility |
| :--- | :--- | :--- |
| **Models** | `backend/src/models/Invitation.js` | Single-use expiring team invitations (`tokenHash`, `email`, `role`, `departmentId`, `expiresAt`, `acceptedAt`, `revokedAt`). |
| **Models** | `backend/src/models/AuditLog.js` | Extended `entityType` enum with `"membership"` and `"invitation"`. |
| **Templates** | `backend/src/utils/emailTemplates.js` | Added `buildTeamInvitationEmail` with inline logo & accept URL. |
| **Validations** | `backend/src/validations/teamValidation.js` | Zod schemas for creating invitations, accepting invitations, and updating member role/department/status. |
| **Validations** | `backend/src/validations/analyticsValidation.js` | Filters for `/analytics/*` (`startDate`, `endDate`, `departmentId`, `vendorId`, `category`) and `/audit-logs`. |
| **Validations** | `backend/src/validations/meValidation.js` | Schemas for workspace switching, profile updates, and password changes. |
| **Services** | `backend/src/services/teamService.js` | Member list, single-use token invites, resend/revoke, public preview & accept, and last-Admin protection on demotion/suspension. |
| **Services** | `backend/src/services/analyticsService.js` | Added `getSpendAnalytics` (by category, vendor, department), `getRenewalAnalytics` (12-month forecast & risk breakdown), and `exportAnalyticsCsv`. |
| **Services** | `backend/src/services/auditQueryService.js` | Permission-scoped paginated audit history. |
| **Services** | `backend/src/services/authService.js` | Added `switchOrganization`, `updateMyProfile`, and `changeMyPassword`. |
| **Controllers** | `backend/src/controllers/teamController.js`, `auditController.js`, `analyticsController.js`, `authController.js` | HTTP handlers & cookie re-signing on invite accept and workspace switch. |
| **Routes** | `backend/src/routes/memberRoutes.js`, `invitationRoutes.js`, `auditRoutes.js`, `analyticsRoutes.js`, `authRoutes.js`, `meRoutes.js`, `index.js` | Mounts `/members`, `/invitations`, `/audit-logs`, `/analytics/*`, `/auth/switch-organization`, `/me/profile`, and `/me/change-password`. |
| **Seed** | `backend/src/scripts/seedDemo.js` | Idempotent script (`npm run seed`) creating fictional `Northstar Demo Corp` demo data. |

### Frontend (`frontend/src/`)

| Area | File | Responsibility |
| :--- | :--- | :--- |
| **API Clients** | `frontend/src/lib/teamApi.js`, `analyticsApi.js`, `authApi.js` | Team, invitations, audit logs, spend/renewal analytics, CSV export, profile, password, and workspace switch calls. |
| **Layout** | `frontend/src/components/layout/AppShell.js` | All 9 sidebar routes live + multi-workspace switcher dropdown + Profile link. |
| **Pages** | `frontend/src/app/analytics/page.js` | Filtered spend charts (category, vendor, department), 12-month renewal forecast, and CSV export. |
| **Pages** | `frontend/src/app/team/page.js` | Members table (Admin edit role/dept/status), Invite form, Pending Invitations (resend/revoke). |
| **Pages** | `frontend/src/app/accept-invite/page.js` | Public invite acceptance page (`/accept-invite?token=...`). |
| **Pages** | `frontend/src/app/settings/page.js` | Tabbed settings: General, Financial, Renewal & Notifications, Departments, and Audit Logs. |
| **Pages** | `frontend/src/app/profile/page.js` | Personal profile edit, Change Password, workspace memberships switch, and Logout. |

---

## 2. Key Business & Security Rules Implemented

1. **Last-Admin Protection**: Attempting to demote or suspend the only active `Admin` in an organization is rejected (`400`) in `teamService.updateMember`.
2. **Single-Use Expiring Invitations**: Invite tokens are stored as SHA-256 hashes, expire after 7 days, and become unusable immediately once accepted or revoked.
3. **Profile vs. Role Separation**: `/me/profile` only edits personal `name`, `jobTitle`, and `phone`; role & organization membership changes require an `Admin` via `/members/:id`.
4. **Filtered Analytics CSV Export**: `GET /api/v1/analytics/export` exports all contracts matching the active date, department, vendor, and category filters.
