# RenewFlow UI Improvement Checklist

This document tracks the planned UI/UX upgrades for RenewFlow one by one. As each item is implemented and verified, its checkbox will be marked `[x]`.

---

## Progress Tracker

- [x] **1. Global Font (`Geist`) & Base CSS Polish**
- [x] **2. Sidebar Icons & Sticky App Shell**
- [x] **3. Dark & Light Theme Support with Theme Toggler**
- [x] **4. Unified Input, Button & Card Styling**
- [x] **5. Loading Skeletons Instead of Plain Loading Text**
- [x] **6. Dashboard & Analytics Visual + Chart Upgrades**
- [x] **7. Landing Page & Auth Card Visual Polish**
- [x] **8. Stack Dashboard Upcoming Renewals & Recent Activity Vertically (One by One)**

---

## Detailed Plan

### 1. Global Font (`Geist`) & Base CSS Polish
* **Status:** `[x] Completed`
* **Why:** `frontend/src/app/layout.js` loads `Geist` (`--font-geist-sans`) and `Geist_Mono` (`--font-geist-mono`), but `frontend/src/app/globals.css` currently overrides the body font with `Arial, Helvetica, sans-serif`.
* **Changes:**
  * Set `body` font family to `var(--font-geist-sans), system-ui, -apple-system, sans-serif`.
  * Configure `code, pre, .font-mono` to use `var(--font-geist-mono), monospace`.
  * Add clean custom scrollbar styling and smooth font rendering.
* **Target Files:**
  * `frontend/src/app/globals.css`
  * `frontend/src/app/layout.js`

---

### 2. Sidebar Icons & Sticky App Shell
* **Status:** `[x] Completed`
* **Why:** `NAV_ITEMS` in `navigation.js` currently display text only, and neither the sidebar nor the top header stays pinned while scrolling long lists or forms.
* **Changes:**
  * Add crisp inline SVG icons for all 9 navigation routes (`Dashboard`, `Contracts`, `Vendors`, `Renewal Center`, `Approvals`, `Analytics`, `Notifications`, `Team`, `Settings`).
  * Make the desktop sidebar `md:sticky md:top-0 md:h-screen` so navigation and workspace switching are always accessible.
  * Make the top bar (`header.js`) `sticky top-0 z-20 backdrop-blur-md` with a clean border divider.
* **Target Files:**
  * `frontend/src/components/layout/navigation.js`
  * `frontend/src/components/layout/header.js`

---

### 3. Dark & Light Theme Support with Theme Toggler
* **Status:** `[x] Completed`
* **Why:** RenewFlow currently uses hardcoded dark colors (`bg-slate-950`, `bg-slate-900`, `text-white`), with no option for users who prefer a bright, high-contrast light workspace.
* **Changes:**
  * Build a reusable theme context/hook (`frontend/src/components/shared/ThemeProvider.js`) that persists the user's preference (`"dark"` | `"light"`) in `localStorage`, sets `data-theme` / `class="dark"` on `<html>`, and avoids hydration flash.
  * Build a clean sun/moon **Theme Toggler** button (`frontend/src/components/ui/ThemeToggle.js`) placed in:
    * Top header (`frontend/src/components/layout/header.js`) for all logged-in pages.
    * Public landing/auth header (`frontend/src/app/page.js`, `/login`, `/register`) so the toggle is available everywhere.
  * Introduce semantic CSS theme tokens in `globals.css` (and Tailwind dark/light surface classes) across `AppShell`, `Select`, `NotificationPopupCenter`, cards, tables, modals, inputs, and badges so both **Dark Mode** and **Light Mode** look crisp, readable, and properly contrasted.
* **Target Files:**
  * `frontend/src/app/globals.css`
  * `frontend/src/app/layout.js`
  * `frontend/src/components/shared/ThemeProvider.js` *(new)*
  * `frontend/src/components/ui/ThemeToggle.js` *(new)*
  * `frontend/src/components/layout/header.js`, `navigation.js`, `maincontent.js`
  * `frontend/src/components/ui/Select.js`, `PasswordInput.js`
  * `frontend/src/components/shared/NotificationPopupCenter.js`, `ConfirmDialog.js`, `EmptyState.js`
  * Feature/app pages (`page.js`, `login`, `register`, `dashboard`, `contracts`, `vendors`, `renewals`, `approvals`, `analytics`, `notifications`, `team`, `settings`, `onboarding`, `profile`)

---

### 4. Unified Input, Button & Card Styling
* **Status:** `[x] Completed`
* **Why:** `<Select>` dropdowns already use `rounded-xl`, smooth shadows, and `focus:ring-2 focus:ring-indigo-500/25`, while many `<input>`, `<textarea>`, and button controls still use plain `rounded-lg` without unified focus rings or hover states.
* **Changes:**
  * Define consistent reusable utility classes or shared styling rules for inputs, textareas, primary/secondary buttons, and surface cards.
  * Standardize border radius (`rounded-xl`), focus rings (`focus:ring-2 focus:ring-indigo-500/25`), transitions, and disabled states across auth forms, contract/vendor forms, filters, and settings.
* **Target Files:**
  * `frontend/src/app/globals.css`
  * `frontend/src/components/ui/PasswordInput.js`
  * `frontend/src/components/features/ContractForm.js`, `VendorFormModal.js`, `ImportContractsModal.js`
  * App pages with forms/filters

---

### 5. Loading Skeletons Instead of Plain Loading Text
* **Status:** `[x] Completed`
* **Why:** Most pages currently show centered `"Loading..."` strings or `"—"` dashes while fetching API data, causing layout jumps.
* **Changes:**
  * Create a reusable skeleton loader component (`frontend/src/components/shared/Skeleton.js`) for KPI cards, table rows, and notification lists.
  * Replace plain `"Loading..."` states on Dashboard, Contracts, Vendors, Renewals, Approvals, Analytics, Notifications, Team, and Settings.
* **Target Files:**
  * `frontend/src/components/shared/Skeleton.js` *(new)*
  * Data-fetching app pages

---

### 6. Dashboard & Analytics Visual + Chart Upgrades
* **Status:** `[x] Completed`
* **Why:** KPI cards and bar charts in `dashboard/page.js` and `analytics/page.js` rely on plain `title=""` attributes for hover values and lack visual KPI icon badges.
* **Changes:**
  * Add category icon badges and subtle hover elevation to Dashboard and Analytics KPI cards.
  * Add styled hover tooltips/value pills above the 6-month and 12-month forecast bars and smoother progress bars with percentage indicators.
  * Improve table row hover states and action link styling.
* **Target Files:**
  * `frontend/src/app/dashboard/page.js`
  * `frontend/src/app/analytics/page.js`

---

### 7. Landing Page & Auth Card Visual Polish
* **Status:** `[x] Completed`
* **Why:** `frontend/src/app/page.js` and auth pages (`/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`) can present a stronger first impression.
* **Changes:**
  * Add subtle ambient gradient highlights and grid accents on the landing hero.
  * Add a compact interactive-style RenewFlow preview card (showing sample renewal deadline, risk pill, and annualized spend summary) on the hero section alongside feature icons on highlight cards.
  * Match auth cards (`/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/accept-invite`) to the upgraded theme system and unified input styling.
* **Target Files:**
  * `frontend/src/app/page.js`
  * `frontend/src/app/login/page.js`, `register/page.js`, `verify-email/page.js`, `forgot-password/page.js`, `reset-password/page.js`, `accept-invite/page.js`

---

### 8. Stack Dashboard Upcoming Renewals & Recent Activity Vertically (One by One)
* **Status:** `[x] Completed`
* **Why:** Currently on the Dashboard (`frontend/src/app/dashboard/page.js`), **Upcoming Renewals** (`lg:col-span-2`) and **Recent Activity** render side by side in a 3-column grid (`grid gap-6 lg:grid-cols-3`), making the activity panel narrow and squeezing the renewals table.
* **Changes:**
  * Stack **Upcoming Renewals** and **Recent Activity** one below the other (full-width vertical sections) instead of side by side.
  * Give both cards full width so table columns and audit activity entries breathe cleanly without crowding.
* **Target Files:**
  * `frontend/src/app/dashboard/page.js`

---

## Final Verification Gate
Once all 8 items above are implemented:
- [x] Run `cd frontend; npm run lint` with 0 errors/warnings
- [x] Run `cd frontend; npm run build` and confirm all 22 routes compile cleanly
- [x] Check off every completed item (`[x]`) in this file
