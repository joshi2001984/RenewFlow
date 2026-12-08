# RenewFlow — Phase 1 Complete Architecture & Flow Guide

This document explains everything implemented in **Phase 1** (Project Foundation, Multi-Tenant Authentication, Email OTP Verification, Password Reset, and Protected Dashboard Shell)—including **which file handles what** across `frontend/` and `backend/`.

---

## 1. High-Level Architecture

```
Browser (Next.js App Router on :3000)
  │  fetch(..., { credentials: "include" }) via frontend/src/lib/api.js
  ▼
Express REST API (:5000/api/v1)
  ├─ Security & Parsing (app.js): helmet, cors(origin, credentials), json, cookieParser
  ├─ Route Dispatch (routes/index.js)
  ├─ Rate Limiter & Zod Validation (authRoutes.js + middleware/validate.js)
  ├─ Auth & Tenant Guards (middleware/auth.js): authenticate -> resolveOrganization -> authorize
  ├─ Controllers (controllers/*): thin HTTP req/res + cookie handling
  ├─ Services (services/*): business rules, bcrypt, JWT, OTPs, MongoDB writes
  ├─ Models (models/*): Mongoose schemas & indexes -> MongoDB
  └─ Email (config/email.js + utils/emailTemplates.js): Nodemailer SMTP + cid:renewflow-logo
```

---

## 2. Where Every File Lives & What It Does

### Backend (`backend/src/`)

| Layer | File | Responsibility |
| :--- | :--- | :--- |
| **Entry** | `backend/src/server.js` | Connects MongoDB (`connectDB`), starts Express on `PORT`, handles graceful `SIGINT`/`SIGTERM` shutdown. |
| **Express App** | `backend/src/app.js` | Configures `trust proxy`, `helmet`, strict `cors` (`CLIENT_URL` + `credentials: true`), JSON body parser, `cookieParser`, mounts `/api/v1`, and attaches `notFoundHandler` + `errorHandler`. |
| **Config** | `backend/src/config/env.js` | Loads `.env` and exports typed config (`port`, `nodeEnv`, `mongodbUri`, `clientUrl`, `jwtSecret`, `smtp*`, `platformAlertEmail`). |
| **Database** | `backend/src/config/db.js` | Connects Mongoose to `MONGODB_URI`. |
| **Email** | `backend/src/config/email.js` | Sends emails via Nodemailer SMTP (or logs `[DEV EMAIL]` to console in `development` if SMTP is not set; errors in `production` if unconfigured). |
| **Email Assets** | `backend/src/assets/renewflow-logo.png` | RenewFlow PNG logo attached inline via `cid:renewflow-logo`. |
| **Email Templates** | `backend/src/utils/emailTemplates.js` | Shared HTML layout (`wrapEmailLayout`) + 4 templates: registration OTP, welcome confirmation, platform new-workspace alert, and password reset OTP. |
| **Response Utils** | `backend/src/utils/apiResponse.js` | Standard envelopes: `sendSuccess` (`{ success: true, data, message }`) and `sendError` (`{ success: false, message, errors }`). |
| **Error Class** | `backend/src/utils/AppError.js` | Operational error class carrying `statusCode` and field `errors`. |
| **Middleware** | `backend/src/middleware/validate.js` | Runs Zod schemas on `req.body`, `req.query`, `req.params`. |
| **Middleware** | `backend/src/middleware/auth.js` | `authenticate` (reads `renewflow_token` cookie & verifies active `User`), `resolveOrganization` (resolves active `Membership` & sets `req.organizationId` + `req.role`), `authorize(...roles)` (RBAC guard). |
| **Middleware** | `backend/src/middleware/errorHandler.js` | Formats `AppError`, `ZodError`, Mongoose validation/cast/duplicate-key (`11000`), and JWT errors into standard JSON. |
| **Models** | `backend/src/models/User.js` | Global identity: `name`, unique lowercase `email`, hidden `passwordHash`, `status`, `emailVerified`, `emailVerifiedAt`, `profile`. |
| **Models** | `backend/src/models/Organization.js` | Tenant workspace: `name`, `industry`, `size`, `currency` (`USD`), `timezone` (`UTC`), `settings`. |
| **Models** | `backend/src/models/Membership.js` | Links `User` ↔ `Organization` with `role` (`Admin \| Finance \| Employee`) and unique `(organizationId, userId)` index. |
| **Models** | `backend/src/models/Otp.js` | Stores HMAC-SHA256 hashed 6-digit OTPs for `email_verification` and `password_reset`, `attempts` (max 5), `usedAt`, and 10-min TTL on `expiresAt`. |
| **Validations** | `backend/src/validations/authValidation.js` | Zod schemas for register, verify-email, resend-verification-otp, login, forgot-password, and reset-password. |
| **Services** | `backend/src/services/authService.js` | Core auth, OTP generation/verification, workspace creation with rollback, role resolution, and post-verification emails. |
| **Controllers** | `backend/src/controllers/authController.js` | Thin HTTP handlers + sets/clears HTTP-only `renewflow_token` cookie. |
| **Routes** | `backend/src/routes/index.js` | Mounts `/health`, `/auth`, and `/me` under `/api/v1`. |
| **Routes** | `backend/src/routes/healthRoutes.js` | `GET /api/v1/health` (returns server + MongoDB status). |
| **Routes** | `backend/src/routes/authRoutes.js` | Rate-limited auth endpoints (`/register`, `/verify-email`, `/resend-verification-otp`, `/login`, `/logout`, `/forgot-password`, `/reset-password`). |
| **Routes** | `backend/src/routes/meRoutes.js` | Protected `GET /api/v1/me` (runs `authenticate` → `resolveOrganization`). |

### Frontend (`frontend/src/`)

| Area | File | Responsibility |
| :--- | :--- | :--- |
| **API Client** | `frontend/src/lib/api.js` | Centralized `apiRequest` wrapper with `credentials: "include"` and `ApiError`. |
| **Auth API** | `frontend/src/lib/authApi.js` | Typed functions calling `/auth/*` and `/me`. |
| **Hooks** | `frontend/src/lib/useOtpCountdown.js` | Real-time 10-minute (`MM:SS`) countdown hook synced to `expiresAt`. |
| **UI Components** | `frontend/src/components/ui/PasswordInput.js` | Password input with Eye (visible) / Eye-with-strikethrough (hidden) toggle button. |
| **Shared Components** | `frontend/src/components/shared/OtpCountdownBanner.js` | Countdown timer box + progress bar + expired alert. |
| **Layout Shell** | `frontend/src/components/layout/AppShell.js` | Authenticated sidebar + mobile drawer + workspace/role display + Logout button. |
| **Pages** | `frontend/src/app/page.js` | Public landing page (`/`) with links to `/register` and `/login`. |
| **Pages** | `frontend/src/app/register/page.js` | Workspace registration form (`/register`) → redirects to `/verify-email`. |
| **Pages** | `frontend/src/app/verify-email/page.js` | 6-digit email verification OTP form (`/verify-email`) with live 10-min countdown & Resend OTP. |
| **Pages** | `frontend/src/app/login/page.js` | Sign-in form (`/login`) with `rememberMe`, forgot-password link, and unverified-email redirect link. |
| **Pages** | `frontend/src/app/forgot-password/page.js` | Requests password reset OTP (`/forgot-password`) → redirects to `/reset-password`. |
| **Pages** | `frontend/src/app/reset-password/page.js` | Resets password via 6-digit OTP (`/reset-password`) with live 10-min countdown & Resend OTP. |
| **Pages** | `frontend/src/app/dashboard/page.js` | Protected `/dashboard` calling `GET /api/v1/me`; redirects to `/login` on `401`/`403`. |

---

## 3. End-to-End Flows (Step by Step)

### Flow A: Registration + Email OTP Verification + Platform Alert

1. **User submits form on `/register`** (`frontend/src/app/register/page.js`):
   * Fields: `name`, `email`, `company`, `password`, `confirmPassword`.
   * Client checks basic lengths/matching, then calls `registerAccount(form)` → `POST /api/v1/auth/register`.
2. **Backend validation & rate limit** (`authRoutes.js` → `validate(registerSchema)`):
   * `authLimiter` allows up to 25 requests / 15 min per IP.
   * `registerSchema` checks required fields and `password === confirmPassword`.
3. **Workspace + unverified user creation** (`authService.registerUser`):
   * Checks if normalized email already exists in `User`:
     * If verified → `409 Conflict`.
     * If unverified → `409` with `code: "EMAIL_NOT_VERIFIED"` (frontend shows `"Verify this email now →"` link).
   * Hashes password with `bcryptjs` (`SALT_ROUNDS = 12`).
   * Creates:
     1. `User` (`emailVerified: false`)
     2. `Organization` (`name: company`)
     3. `Membership` (`role: "Admin"`, `status: "active"`)
   * Calls `createAndSendOtp(..., purpose: "email_verification")`:
     * Marks any older unused OTPs as used, generates a 6-digit code via `crypto.randomInt(100000, 1000000)`, hashes it with HMAC-SHA256, saves to `Otp` with `expiresAt = now + 10 min`, and sends the branded HTML email (`buildVerifyRegistrationOtpEmail` with `cid:renewflow-logo`).
   * If any step fails, rolls back created records cleanly.
   * **Important:** Does **not** set a login cookie yet. Returns `201` with `{ email, company, verificationRequired: true, expiresInSeconds: 600, expiresAt }`.
4. **Frontend redirects to `/verify-email?email=...&expiresAt=...`** (`frontend/src/app/verify-email/page.js`):
   * `useOtpCountdown` starts a live `10:00` → `00:00` timer shown in `OtpCountdownBanner`.
   * Clicking **Resend OTP** hits `POST /api/v1/auth/resend-verification-otp`, invalidates old OTPs, emails a new 6-digit code, and resets the timer to `10:00`.
5. **User submits OTP on `/verify-email`** → `POST /api/v1/auth/verify-email`:
   * `authService.verifyRegistrationEmail` calls `verifyAndConsumeOtp({ email, otp, purpose: "email_verification" })`:
     * Finds newest unused OTP for `(email, purpose)`.
     * Rejects if missing or `expiresAt <= now` (`400`).
     * Locks after 5 wrong attempts (`429`).
     * Compares HMAC hash using `crypto.timingSafeEqual`. Wrong code increments `attempts` (`400`).
     * Marks OTP `usedAt = now`.
   * Marks `User.emailVerified = true`, `emailVerifiedAt = now`.
   * Sends **two post-verification emails** (`sendPostVerificationNotifications`):
     1. **To User**: `buildWelcomeSecurityEmail` confirming workspace activation & `Admin` role.
     2. **To Platform Owner** (if `PLATFORM_ALERT_EMAIL` is set in `backend/.env`): `buildPlatformNewWorkspaceAlertEmail` with workspace name, owner name, email, and UTC timestamp.
   * Signs JWT (`{ sub: user._id, orgId: organization._id }`, expires in `7d`) and `authController.verifyEmail` sets HTTP-only cookie `renewflow_token`.
6. **Frontend navigates to `/dashboard`**.

---

### Flow B: Direct Login

1. **User submits `/login`** (`frontend/src/app/login/page.js`) → `POST /api/v1/auth/login` (`{ email, password, rememberMe }`).
2. **`authService.loginUser`**:
   * Looks up `User` by normalized email (`+passwordHash`).
   * Verifies password (`401` if invalid) and `user.status === "active"` (`403` if suspended).
   * Logs the user in directly without requiring an OTP (even if `emailVerified` is not yet set).
   * Loads active `Membership` + `Organization` records.
   * Signs JWT (`30d` if `rememberMe`, else `7d`) and sets HTTP-only `renewflow_token` cookie.
3. **Frontend navigates to `/dashboard`**.

---

### Flow C: Protected Session & How Roles (`Admin` / `Finance` / `Employee`) Work

1. **`/dashboard` mounts** (`frontend/src/app/dashboard/page.js`) → calls `fetchCurrentSession()` → `GET /api/v1/me` (browser sends `renewflow_token` cookie automatically because `credentials: "include"` is set in `api.js`).
2. **Middleware chain on `/api/v1/me`** (`routes/meRoutes.js`):
   * **`authenticate`** (`middleware/auth.js`):
     * Reads `req.cookies.renewflow_token`, verifies JWT signature & expiry.
     * Queries `User` and checks `status === "active"`. Sets `req.user`.
   * **`resolveOrganization`** (`middleware/auth.js`):
     * Picks candidate org from `x-organization-id` header or JWT `orgId` claim.
     * Queries MongoDB `Membership` for `{ userId: req.user._id, organizationId, status: "active" }` (never trusts a client org ID unless active membership exists!).
     * Populates `req.organization`, sets `req.organizationId`, `req.membership`, and **`req.role`** (`"Admin"`, `"Finance"`, or `"Employee"`).
   * **`authorize(...allowedRoles)`** *(used on role-restricted routes)*:
     * Rejects with `403` if `req.role` is not in `allowedRoles`.
3. **Dashboard UI**:
   * If `401` or `403` → redirects to `/login`.
   * Otherwise renders `AppShell` + organization name, role badge, currency, and timezone.

---

### Flow D: Forgot Password & Reset Password (Email OTP)

1. **User enters email on `/forgot-password`** → `POST /api/v1/auth/forgot-password` (`resetLimiter`: max 15 req / 15 min).
2. **`authService.requestPasswordReset`**:
   * If active user exists, runs `createAndSendOtp(..., purpose: "password_reset")` with `buildPasswordResetOtpEmail` (branded HTML + logo + 6-digit OTP + 10-min validity).
   * Always returns `200` with `{ expiresInSeconds: 600, expiresAt }` so attackers cannot probe which emails are registered.
3. **Frontend redirects to `/reset-password?email=...&expiresAt=...`**:
   * Displays live `10:00` countdown (`OtpCountdownBanner`), email, 6-digit OTP, `newPassword`, and `confirmPassword` (both using `PasswordInput` eye toggle).
   * When timer reaches `00:00`, submit disables and prompts **Resend OTP**.
4. **User submits form** → `POST /api/v1/auth/reset-password`:
   * Validates inputs with `resetPasswordSchema` (including `newPassword === confirmPassword`).
   * Consumes OTP via `verifyAndConsumeOtp(..., purpose: "password_reset")`.
   * Hashes new password with `bcryptjs` and saves `User.passwordHash` (also marks `emailVerified = true` if previously unverified).
5. **Frontend redirects to `/login?reset=1`**, showing `"Password reset successfully"`.

---

### Flow E: Logout

1. User clicks **Logout** in `AppShell.js` → calls `POST /api/v1/auth/logout`.
2. `authController.logout` clears the `renewflow_token` cookie (`res.clearCookie(...)`).
3. Frontend redirects to `/login`.

---

## 4. Security Measures Built into Phase 1

* **HTTP-Only Cookies (`renewflow_token`)**: JavaScript in the browser cannot read the JWT (`xss`-resistant); uses `sameSite: "lax"` in dev and `sameSite: "none"` + `secure: true` in production.
* **Tenant Isolation by Design**: `resolveOrganization` derives `req.organizationId` and `req.role` exclusively from MongoDB `Membership`.
* **OTP Hardening**: 6-digit `crypto.randomInt`, stored as HMAC-SHA256 hashes (never plaintext), constant-time comparison (`crypto.timingSafeEqual`), 10-minute TTL expiry, single-use invalidation, and 5-attempt lockout.
* **Rate Limiting**: Separate rate limiters (`authLimiter` and `resetLimiter`) protect `/register`, `/login`, `/verify-email`, `/resend-verification-otp`, `/forgot-password`, and `/reset-password`.
* **No Email Enumeration**: `/forgot-password` and `/resend-verification-otp` always return uniform `200` responses; `/login` returns generic `"Invalid email or password"` (`401`) for unknown email or wrong password.
