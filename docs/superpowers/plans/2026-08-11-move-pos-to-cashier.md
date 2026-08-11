# Move Public Terminal POS into Cashier + Add Sidebar Page — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the public-terminal booking route (`/booking`) into the auth-gated cashier section at `/cashier/booking`, relocate the existing list view to `/cashier/booking-list`, and add a "New Booking" sidebar entry registered through the existing `Page` model + `cashier.access` RBAC.

**Architecture:** Pure file relocation (`git mv` for history) + a `Page` model row update in the seed + an icon key registration. No new Prisma model, no new permission key, no `proxy.ts` change, no component rewrites. The POS components are imported as-is into the new (protected) path; the list components move to a new sub-route and their cross-imports in `today`/`history` pages are updated.

**Tech Stack:** Next.js 16 (App Router) · React 19 · Prisma 7 · TypeScript 5 · lucide-react · better-auth · shadcn/ui.

---

## Global Constraints

- **TypeScript strict** — no `any` casts to bypass new type errors. Fix the type properly.
- **Lint-strict** — `npm run lint` must stay clean for changed files (project default).
- **Pre-commit hooks** — none configured (per CLAUDE.md); commits do not require prompts.
- **Env file** — `.env` is git-ignored; never commit secrets.
- **Route group convention** — `(group)` parens are organizational only; they do not appear in the URL.
- **Sidebar is dynamic** — `components/cashier/cashier-sidebar.tsx` reads nav items from the `Page` Prisma model. New sidebar items require (a) a `Page` row in the DB and (b) the icon key registered in `lib/icons/page-icons.ts`.
- **Permission reuse** — cashier `Page` rows must reference the `cashier.access` permission (already granted to the cashier `Role` via `ROLE_PERMISSION_KEYS.cashier`).
- **Existing test files** — `tests/cashier-bookings-list.spec.ts` and `tests/cashier-booking.spec.ts` exist. Do not delete or rename them; if their imports point at moved files, update the imports as part of the relevant task.

---

## File Structure

**Created:**
- `app/(protected)/cashier/booking-list/page.tsx` (moved from `app/(protected)/cashier/booking/page.tsx`)
- `app/(protected)/cashier/booking-list/loading.tsx` (moved)
- `app/(protected)/cashier/booking-list/_components/cashier-bookings-filters.tsx` (moved)
- `app/(protected)/cashier/booking-list/_components/cashier-bookings-table.tsx` (moved)
- `app/(protected)/cashier/booking-list/_components/cashier-bookings-table-skeleton.tsx` (moved)
- `app/(protected)/cashier/booking-list/_components/cashier-bookings-pagination.tsx` (moved)
- `app/(protected)/cashier/booking-list/_components/check-in-button.tsx` (moved)
- `app/(protected)/cashier/booking-list/_components/no-show-button.tsx` (moved)
- `app/(protected)/cashier/booking-list/_components/time-left-cell.tsx` (moved)

**Replaced (moved into):**
- `app/(protected)/cashier/booking/layout.tsx` ← from `app/(public-terminal)/booking/layout.tsx`
- `app/(protected)/cashier/booking/page.tsx` ← from `app/(public-terminal)/booking/page.tsx`
- `app/(protected)/cashier/booking/_components/cashier-dashboard-client.tsx` (moved)
- `app/(protected)/cashier/booking/_components/cashier-header.tsx` (moved)
- `app/(protected)/cashier/booking/_components/checkout-card.tsx` (moved)
- `app/(protected)/cashier/booking/_components/court-grid.tsx` (moved)
- `app/(protected)/cashier/booking/_components/customer-filled-state.tsx` (moved)
- `app/(protected)/cashier/booking/_components/customer-search-panel.tsx` (moved)
- `app/(protected)/cashier/booking/_components/inline-selection-summary.tsx` (moved)
- `app/(protected)/cashier/booking/_components/payment-empty-state.tsx` (moved)
- `app/(protected)/cashier/booking/_components/payment-filled-state.tsx` (moved)
- `app/(protected)/cashier/booking/_components/time-slot-picker.tsx` (moved)
- `app/(protected)/cashier/booking/_components/modals/walk-in-dialog.tsx` (moved)
- `app/(protected)/cashier/booking/_components/modals/payment-dialog.tsx` (moved)

**Modified:**
- `app/(protected)/cashier/today/page.tsx` — update import paths from `../booking/_components/...` to `../booking-list/_components/...`
- `app/(protected)/cashier/history/page.tsx` — same import-path update
- `lib/icons/page-icons.ts` — add `PlusCircle` import + `'plus-circle': PlusCircle` to `PAGE_ICONS`
- `prisma/seed.ts` — update the `pageSeeds` cashier block: rename `/cashier/booking` entry to `displayName: 'New Booking'` with `icon: 'plus-circle'`; add new `/cashier/booking-list` entry with `displayName: 'Bookings'`, `icon: 'list-ordered'`

**Deleted:**
- `app/(public-terminal)/` (entire directory, after the moves)

---

### Task 1: Register the `plus-circle` icon key

**Files:**
- Modify: `lib/icons/page-icons.ts` (add import + entry in `PAGE_ICONS`)

**Interfaces:**
- Consumes: existing `PAGE_ICONS` map and `PageIconKey` type in `lib/icons/page-icons.ts:41-63`
- Produces: `'plus-circle'` key resolvable by `getPageIcon()` so the new sidebar `Page` row can render a `PlusCircle` lucide icon.

- [ ] **Step 1: Add the import + entry**

In `lib/icons/page-icons.ts`:

1. Add `PlusCircle` to the `lucide-react` import block (alphabetical position — after `MapPin`, before `Clock`):

```ts
import {
  LayoutDashboard,
  Calendar,
  CalendarCheck,
  History,
  ListOrdered,
  Settings,
  Shield,
  FileText,
  User,
  Users,
  BookOpen,
  Tag,
  Home,
  LogIn,
  Briefcase,
  CreditCard,
  KeyRound,
  MapPin,
  PlusCircle,
  Clock,
} from 'lucide-react';
```

2. Add the entry to `PAGE_ICONS` (between `'map-pin'` and `'clock'`):

```ts
export const PAGE_ICONS = {
  dashboard: LayoutDashboard,
  calendar: Calendar,
  'calendar-check': CalendarCheck,
  history: History,
  'list-ordered': ListOrdered,
  settings: Settings,
  shield: Shield,
  'file-text': FileText,
  user: User,
  users: Users,
  'book-open': BookOpen,
  tag: Tag,
  home: Home,
  'log-in': LogIn,
  briefcase: Briefcase,
  'credit-card': CreditCard,
  'key-round': KeyRound,
  'map-pin': MapPin,
  'plus-circle': PlusCircle,
  clock: Clock,
} as const satisfies Record<string, ComponentType<{ className?: string }>>;
```

- [ ] **Step 2: Verify the type stays correct**

Run: `npx tsc --noEmit 2>&1 | grep "page-icons"`
Expected: no output. The `as const satisfies Record<string, ComponentType<{ className?: string }>>` constraint means the new key must be a valid `PageIconKey` — TypeScript will reject any misspelling.

- [ ] **Step 3: Commit**

```bash
git add lib/icons/page-icons.ts
git commit -m "feat(icons): register plus-circle page icon key"
```

---

### Task 2: Move the public POS files into `(protected)/cashier/booking/`

**Files:**
- Move (14 files via `git mv`):
  - `app/(public-terminal)/booking/layout.tsx` → `app/(protected)/cashier/booking/layout.tsx`
  - `app/(public-terminal)/booking/page.tsx` → `app/(protected)/cashier/booking/page.tsx`
  - `app/(public-terminal)/booking/_components/cashier-dashboard-client.tsx` → `app/(protected)/cashier/booking/_components/cashier-dashboard-client.tsx`
  - `app/(public-terminal)/booking/_components/cashier-header.tsx` → `app/(protected)/cashier/booking/_components/cashier-header.tsx`
  - `app/(public-terminal)/booking/_components/checkout-card.tsx` → `app/(protected)/cashier/booking/_components/checkout-card.tsx`
  - `app/(public-terminal)/booking/_components/court-grid.tsx` → `app/(protected)/cashier/booking/_components/court-grid.tsx`
  - `app/(public-terminal)/booking/_components/customer-filled-state.tsx` → `app/(protected)/cashier/booking/_components/customer-filled-state.tsx`
  - `app/(public-terminal)/booking/_components/customer-search-panel.tsx` → `app/(protected)/cashier/booking/_components/customer-search-panel.tsx`
  - `app/(public-terminal)/booking/_components/inline-selection-summary.tsx` → `app/(protected)/cashier/booking/_components/inline-selection-summary.tsx`
  - `app/(public-terminal)/booking/_components/payment-empty-state.tsx` → `app/(protected)/cashier/booking/_components/payment-empty-state.tsx`
  - `app/(public-terminal)/booking/_components/payment-filled-state.tsx` → `app/(protected)/cashier/booking/_components/payment-filled-state.tsx`
  - `app/(public-terminal)/booking/_components/time-slot-picker.tsx` → `app/(protected)/cashier/booking/_components/time-slot-picker.tsx`
  - `app/(public-terminal)/booking/_components/modals/walk-in-dialog.tsx` → `app/(protected)/cashier/booking/_components/modals/walk-in-dialog.tsx`
  - `app/(public-terminal)/booking/_components/modals/payment-dialog.tsx` → `app/(protected)/cashier/booking/_components/modals/payment-dialog.tsx`

**Interfaces:**
- Consumes: existing files in `app/(public-terminal)/booking/`
- Produces: identical files under `app/(protected)/cashier/booking/`. No content change in this task.

- [ ] **Step 1: Move all 14 files with `git mv`**

Run (in PowerShell on Windows, from the project root):

```bash
git mv 'app/(public-terminal)/booking/layout.tsx' 'app/(protected)/cashier/booking/layout.tsx'
git mv 'app/(public-terminal)/booking/page.tsx' 'app/(protected)/cashier/booking/page.tsx'
git mv 'app/(public-terminal)/booking/_components/cashier-dashboard-client.tsx' 'app/(protected)/cashier/booking/_components/cashier-dashboard-client.tsx'
git mv 'app/(public-terminal)/booking/_components/cashier-header.tsx' 'app/(protected)/cashier/booking/_components/cashier-header.tsx'
git mv 'app/(public-terminal)/booking/_components/checkout-card.tsx' 'app/(protected)/cashier/booking/_components/checkout-card.tsx'
git mv 'app/(public-terminal)/booking/_components/court-grid.tsx' 'app/(protected)/cashier/booking/_components/court-grid.tsx'
git mv 'app/(public-terminal)/booking/_components/customer-filled-state.tsx' 'app/(protected)/cashier/booking/_components/customer-filled-state.tsx'
git mv 'app/(public-terminal)/booking/_components/customer-search-panel.tsx' 'app/(protected)/cashier/booking/_components/customer-search-panel.tsx'
git mv 'app/(public-terminal)/booking/_components/inline-selection-summary.tsx' 'app/(protected)/cashier/booking/_components/inline-selection-summary.tsx'
git mv 'app/(public-terminal)/booking/_components/payment-empty-state.tsx' 'app/(protected)/cashier/booking/_components/payment-empty-state.tsx'
git mv 'app/(public-terminal)/booking/_components/payment-filled-state.tsx' 'app/(protected)/cashier/booking/_components/payment-filled-state.tsx'
git mv 'app/(public-terminal)/booking/_components/time-slot-picker.tsx' 'app/(protected)/cashier/booking/_components/time-slot-picker.tsx'
git mv 'app/(public-terminal)/booking/_components/modals/walk-in-dialog.tsx' 'app/(protected)/cashier/booking/_components/modals/walk-in-dialog.tsx'
git mv 'app/(public-terminal)/booking/_components/modals/payment-dialog.tsx' 'app/(protected)/cashier/booking/_components/modals/payment-dialog.tsx'
```

Expected: each `git mv` prints a line like `<new>`; no errors.

- [ ] **Step 2: Confirm the moves succeeded**

Run: `git status --short | head -20`
Expected: 14 lines starting with `R` (rename) from `app/(public-terminal)/booking/...` to `app/(protected)/cashier/booking/...`.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "refactor(cashier): move public terminal POS into (protected)/cashier/booking"
```

---

### Task 3: Move the list view to `(protected)/cashier/booking-list/`

**Files:**
- Move (9 files via `git mv`):
  - `app/(protected)/cashier/booking/page.tsx` → `app/(protected)/cashier/booking-list/page.tsx`
  - `app/(protected)/cashier/booking/loading.tsx` → `app/(protected)/cashier/booking-list/loading.tsx`
  - `app/(protected)/cashier/booking/_components/cashier-bookings-filters.tsx` → `app/(protected)/cashier/booking-list/_components/cashier-bookings-filters.tsx`
  - `app/(protected)/cashier/booking/_components/cashier-bookings-table.tsx` → `app/(protected)/cashier/booking-list/_components/cashier-bookings-table.tsx`
  - `app/(protected)/cashier/booking/_components/cashier-bookings-table-skeleton.tsx` → `app/(protected)/cashier/booking-list/_components/cashier-bookings-table-skeleton.tsx`
  - `app/(protected)/cashier/booking/_components/cashier-bookings-pagination.tsx` → `app/(protected)/cashier/booking-list/_components/cashier-bookings-pagination.tsx`
  - `app/(protected)/cashier/booking/_components/check-in-button.tsx` → `app/(protected)/cashier/booking-list/_components/check-in-button.tsx`
  - `app/(protected)/cashier/booking/_components/no-show-button.tsx` → `app/(protected)/cashier/booking-list/_components/no-show-button.tsx`
  - `app/(protected)/cashier/booking/_components/time-left-cell.tsx` → `app/(protected)/cashier/booking-list/_components/time-left-cell.tsx`

**Interfaces:**
- Consumes: existing files in `app/(protected)/cashier/booking/` (the slot just freed by Task 2's POS move)
- Produces: identical files under `app/(protected)/cashier/booking-list/`. The page still calls `getCashierBookingsAction` and renders the same components.

- [ ] **Step 1: Move all 9 files with `git mv`**

Run:

```bash
git mv 'app/(protected)/cashier/booking/page.tsx' 'app/(protected)/cashier/booking-list/page.tsx'
git mv 'app/(protected)/cashier/booking/loading.tsx' 'app/(protected)/cashier/booking-list/loading.tsx'
git mv 'app/(protected)/cashier/booking/_components/cashier-bookings-filters.tsx' 'app/(protected)/cashier/booking-list/_components/cashier-bookings-filters.tsx'
git mv 'app/(protected)/cashier/booking/_components/cashier-bookings-table.tsx' 'app/(protected)/cashier/booking-list/_components/cashier-bookings-table.tsx'
git mv 'app/(protected)/cashier/booking/_components/cashier-bookings-table-skeleton.tsx' 'app/(protected)/cashier/booking-list/_components/cashier-bookings-table-skeleton.tsx'
git mv 'app/(protected)/cashier/booking/_components/cashier-bookings-pagination.tsx' 'app/(protected)/cashier/booking-list/_components/cashier-bookings-pagination.tsx'
git mv 'app/(protected)/cashier/booking/_components/check-in-button.tsx' 'app/(protected)/cashier/booking-list/_components/check-in-button.tsx'
git mv 'app/(protected)/cashier/booking/_components/no-show-button.tsx' 'app/(protected)/cashier/booking-list/_components/no-show-button.tsx'
git mv 'app/(protected)/cashier/booking/_components/time-left-cell.tsx' 'app/(protected)/cashier/booking-list/_components/time-left-cell.tsx'
```

Expected: 9 rename lines in `git status`.

- [ ] **Step 2: Verify the cashier/booking directory state**

Run: `ls 'app/(protected)/cashier/booking/' 2>&1; echo '---'; ls 'app/(protected)/cashier/booking-list/' 2>&1`
Expected:
- `app/(protected)/cashier/booking/` shows the moved POS contents (layout.tsx, page.tsx, _components/, _components/modals/).
- `app/(protected)/cashier/booking-list/` shows page.tsx, loading.tsx, _components/.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "refactor(cashier): move bookings list view to /cashier/booking-list"
```

---

### Task 4: Update cross-imports in `today` and `history` pages

**Files:**
- Modify: `app/(protected)/cashier/today/page.tsx` (replace `../booking/_components/...` → `../booking-list/_components/...`)
- Modify: `app/(protected)/cashier/history/page.tsx` (same replacement)

**Interfaces:**
- Consumes: `CashierBookingsTable`, `CashierBookingsFilters`, `CashierBookingsPagination`, `CashierBookingsTableSkeleton` from `app/(protected)/cashier/booking-list/_components/...`
- Produces: `today/page.tsx` and `history/page.tsx` that import from the new path.

- [ ] **Step 1: Inspect today's import line(s)**

Run: `grep -nE "from '\.\./booking/_components" 'app/(protected)/cashier/today/page.tsx'`
Expected: a small number of import lines like `import { CashierBookingsTable } from '../booking/_components/cashier-bookings-table';`.

- [ ] **Step 2: Replace `../booking/_components` with `../booking-list/_components` in `today/page.tsx`**

In `app/(protected)/cashier/today/page.tsx`, replace every occurrence of the string `../booking/_components/` with `../booking-list/_components/`. Use `replace_all: true` in the Edit tool to do this in one call (there are 3 import lines — `CashierBookingsTable`, `CashierBookingsFilters`, `CashierBookingsPagination`).

- [ ] **Step 3: Repeat the same replacement in `history/page.tsx`**

In `app/(protected)/cashier/history/page.tsx`, replace every occurrence of `../booking/_components/` with `../booking-list/_components/` (`replace_all: true`).

- [ ] **Step 4: Confirm no stale `../booking/_components/` references remain**

Run: `grep -rnE "from '\.\./booking/_components" 'app/(protected)/cashier/'`
Expected: no output. Any remaining matches are a regression.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "refactor(cashier): update today/history imports to booking-list path"
```

---

### Task 5: Delete the `(public-terminal)` route group

**Files:**
- Delete: `app/(public-terminal)/` (entire directory; should be empty after Task 2's moves)

**Interfaces:**
- Consumes: an empty `app/(public-terminal)/` directory
- Produces: the directory is gone. The `/booking` URL now returns a 404 (Next.js has no matching route).

- [ ] **Step 1: Verify the directory is empty**

Run: `ls -la 'app/(public-terminal)/' 2>&1; echo '---'; ls -la 'app/(public-terminal)/booking/' 2>&1`
Expected: both `ls` commands report "No such file or directory" (Task 2 moved everything out).

- [ ] **Step 2: Remove the empty directory (if it still exists)**

If the directory is still present and empty:

```bash
rmdir 'app/(public-terminal)' 2>&1 || rmdir 'app/(public-terminal)/booking' 2>&1 || true
```

Expected: either the directory is removed, or `rmdir` reports "Directory not empty" (in which case the move was incomplete — go back to Task 2).

- [ ] **Step 3: Confirm the route is gone**

Run: `curl -sI http://localhost:3000/booking 2>&1 | head -1`
Expected: `HTTP/1.1 404 Not Found` (the dev server is running on port 3000 from earlier).

- [ ] **Step 4: Commit (only if Step 2 actually removed something)**

```bash
git add -A
git commit -m "chore(cashier): remove (public-terminal) route group"
```

If `git status` is clean after Step 2, skip the commit.

---

### Task 6: Update `prisma/seed.ts` with the new sidebar `Page` rows

**Files:**
- Modify: `prisma/seed.ts` — update the cashier `Page` entries in the `pageSeeds` array (lines 166-193)

**Interfaces:**
- Consumes: existing `pageSeeds` array; the `permissionIdByKey` map keyed by permission key (e.g. `'cashier.access'`)
- Produces: the `/cashier/booking` row renamed to `displayName: 'New Booking'` with `icon: 'plus-circle'`, plus a new `/cashier/booking-list` row with `displayName: 'Bookings'` and `icon: 'list-ordered'`. Both rows keep `requiredPermissionId: permissionIdByKey.get('cashier.access') ?? null`. The `/cashier/today` and `/cashier/history` rows stay (and their `sortOrder` stays the same).

- [ ] **Step 1: Locate the cashier `Page` block**

Run: `grep -nE "pathPattern.*'/cashier" prisma/seed.ts`
Expected: 4 lines — the existing 4 cashier `Page` rows.

- [ ] **Step 2: Edit the `pageSeeds` array**

In `prisma/seed.ts`, modify the cashier `Page` rows. The current cashier block looks like (around line 183-186):

```ts
// Cashier
{ pathPattern: '/cashier',            displayName: 'Cashier Home',      requiredPermissionId: permissionIdByKey.get('cashier.access') ?? null,  routeType: 'UI', sortOrder: 71,  icon: 'briefcase' },
{ pathPattern: '/cashier/booking',     displayName: 'Bookings',          requiredPermissionId: permissionIdByKey.get('cashier.access') ?? null,  routeType: 'UI', sortOrder: 72,  icon: 'list-ordered' },
{ pathPattern: '/cashier/today', displayName: "Today's Arrivals",  requiredPermissionId: permissionIdByKey.get('cashier.access') ?? null,  routeType: 'UI', sortOrder: 73,  icon: 'calendar-check' },
{ pathPattern: '/cashier/history',    displayName: 'History',           requiredPermissionId: permissionIdByKey.get('cashier.access') ?? null,  routeType: 'UI', sortOrder: 74,  icon: 'history' },
```

Replace the second row (the `/cashier/booking` line) and add a new `/cashier/booking-list` row after it. Resulting block:

```ts
// Cashier
{ pathPattern: '/cashier',            displayName: 'Cashier Home',      requiredPermissionId: permissionIdByKey.get('cashier.access') ?? null,  routeType: 'UI', sortOrder: 71,  icon: 'briefcase' },
{ pathPattern: '/cashier/booking',     displayName: 'New Booking',       requiredPermissionId: permissionIdByKey.get('cashier.access') ?? null,  routeType: 'UI', sortOrder: 72,  icon: 'plus-circle' },
{ pathPattern: '/cashier/booking-list', displayName: 'Bookings',         requiredPermissionId: permissionIdByKey.get('cashier.access') ?? null,  routeType: 'UI', sortOrder: 73,  icon: 'list-ordered' },
{ pathPattern: '/cashier/today', displayName: "Today's Arrivals",  requiredPermissionId: permissionIdByKey.get('cashier.access') ?? null,  routeType: 'UI', sortOrder: 74,  icon: 'calendar-check' },
{ pathPattern: '/cashier/history',    displayName: 'History',           requiredPermissionId: permissionIdByKey.get('cashier.access') ?? null,  routeType: 'UI', sortOrder: 75,  icon: 'history' },
```

Note: `sortOrder` of `today` and `history` shifts from 73/74 to 74/75 to make room for the new `/cashier/booking-list` row. Order is not strict — adjust as desired — but keeping `booking`/`booking-list` adjacent and `today`/`history` after them is the natural reading order.

- [ ] **Step 3: Commit**

```bash
git add prisma/seed.ts
git commit -m "feat(cashier): rename /cashier/booking sidebar to 'New Booking' + add /cashier/booking-list"
```

---

### Task 7: Run `prisma db seed` to upsert the new sidebar rows

**Files:**
- Touched: DB only (no source file changes). Upsert the cashier `Page` rows.

**Interfaces:**
- Consumes: updated `prisma/seed.ts` from Task 6.
- Produces: the `page` DB table contains the new `/cashier/booking-list` row, and the existing `/cashier/booking` row is updated to `displayName: 'New Booking'`, `icon: 'plus-circle'`.

- [ ] **Step 1: Run the seed**

Run: `npx prisma db seed 2>&1 | tail -10`
Expected: completes without errors; any "Seeded" log lines from the cashier block surface.

- [ ] **Step 2: Verify the new row exists**

Run (via docker exec into the local mariadb container):

```bash
docker exec -i booking_website-mariadb-1 mariadb -uroot -pDefault123 court_booking -e "SELECT pathPattern, displayName, icon FROM page WHERE pathPattern LIKE '/cashier%' ORDER BY sortOrder;"
```

Expected output (4 rows):

```
/cashier              Cashier Home   briefcase
/cashier/booking      New Booking    plus-circle
/cashier/booking-list Bookings       list-ordered
/cashier/today        Today's Arrivals  calendar-check
/cashier/history      History        history
```

- [ ] **Step 3: Commit**

No commit needed — the DB state is not version-controlled.

---

### Task 8: Typecheck and route probes (full verification)

**Files:** none (verification only)

**Interfaces:**
- Consumes: the moved files (Tasks 2-4), the deleted directory (Task 5), the new `Page` rows (Tasks 6-7).
- Produces: zero new type errors, all routes return the expected status codes.

- [ ] **Step 1: Run `npx tsc --noEmit` and capture the count of errors**

Run: `npx tsc --noEmit 2>&1 | tee .tsc-out.txt | tail -5; echo '---'; grep -cE "error TS" .tsc-out.txt`
Expected: every error in the output relates to a pre-existing file (the 26 known pre-existing errors in `actions/court-actions.ts`, `actions/venue-actions.ts`, `data/venue-dto.ts`, `lib/mock-data.ts`, `lib/queries/court.ts`, `lib/queries/venue.ts`). No new errors in:
- `app/(protected)/cashier/booking/...`
- `app/(protected)/cashier/booking-list/...`
- `app/(protected)/cashier/today/page.tsx`
- `app/(protected)/cashier/history/page.tsx`

- [ ] **Step 2: Filter typecheck output to only the moved files**

Run: `grep -E "error TS" .tsc-out.txt | grep -E "cashier/(booking|booking-list|today|history)/" || echo "no new errors in moved files"`
Expected: `no new errors in moved files`.

- [ ] **Step 3: Probe the new and retired routes**

Run:

```bash
curl -sI http://localhost:3000/cashier/booking 2>&1 | head -1
curl -sI http://localhost:3000/cashier/booking-list 2>&1 | head -1
curl -sI http://localhost:3000/cashier/today 2>&1 | head -1
curl -sI http://localhost:3000/cashier/history 2>&1 | head -1
curl -sI http://localhost:3000/booking 2>&1 | head -1
```

Expected:
- `/cashier/booking` → `HTTP/1.1 307` (auth redirect, no session)
- `/cashier/booking-list` → `HTTP/1.1 307`
- `/cashier/today` → `HTTP/1.1 307`
- `/cashier/history` → `HTTP/1.1 307`
- `/booking` → `HTTP/1.1 404`

- [ ] **Step 4: Clean up the temp file**

```bash
rm -f .tsc-out.txt
```

- [ ] **Step 5: Commit (only if Step 2 found a fix in a moved file)**

If Step 2 surfaced a new error in a moved file and you fixed it, commit the fix. Otherwise skip.

---

### Task 9: Browser smoke test (manual)

**Files:** none (manual QA)

**Interfaces:**
- Consumes: a running dev server on port 3000 + the migrated routes
- Produces: confidence that the cashier flows end-to-end

- [ ] **Step 1: Sign in as the cashier**

Open `http://localhost:3000/auth/cashier/login` in a browser. The email and password fields should be pre-filled (`cashier@example.com` / `Cashier123!` from `NEXT_PUBLIC_CASHIER_*` env vars). Click **Login as Cashier**.

Expected: redirects to `/cashier` (which itself redirects to `/cashier/booking` per `app/(protected)/cashier/page.tsx`).

- [ ] **Step 2: Confirm the sidebar**

In the cashier sidebar, confirm the entries are (in `sortOrder` order):
1. Cashier Home
2. **New Booking** (icon: plus-circle) → `/cashier/booking`
3. **Bookings** (icon: list-ordered) → `/cashier/booking-list`
4. Today's Arrivals (icon: calendar-check) → `/cashier/today`
5. History (icon: history) → `/cashier/history`

- [ ] **Step 3: Click "New Booking"**

Click the **New Booking** item. The URL should be `/cashier/booking`. The page should render the POS UI: a slim date/clock header at the top, a 3-column layout (court grid + time-slot picker + inline selection summary on the left, sticky checkout card on the right).

- [ ] **Step 4: Create a booking**

Run through the POS flow end-to-end: select a court, pick hours, search for a customer (e.g. a known one from `data/cashier-booking-seed.ts`), take payment (CASH, with a `cashTendered` ≥ total), and click **Confirm Booking**. Expected: success toast; the new booking appears in `/cashier/booking-list` and `/cashier/today` (after refresh).

- [ ] **Step 5: Confirm `/booking` is dead**

Open `http://localhost:3000/booking` in a fresh tab. Expected: 404 page.

- [ ] **Step 6: Commit (only if a manual fix was needed)**

If any step surfaced a bug that was fixed during the smoke test, commit the fix. Otherwise the task is complete.

---

## Self-Review

**Spec coverage:**
- Move public POS to `/cashier/booking` — Task 2 ✓
- Relocate list view to `/cashier/booking-list` — Task 3 ✓
- Delete `(public-terminal)` — Task 5 ✓
- New sidebar entry registered via Page model + RBAC — Tasks 6, 7 ✓
- Icon key registered in `lib/icons/page-icons.ts` — Task 1 ✓
- Cross-imports in `today`/`history` updated — Task 4 ✓
- Verification: typecheck, route probes, smoke test — Tasks 8, 9 ✓

**Placeholder scan:** No "TBD" / "TODO" / "implement later" / "fill in details". Every step is concrete.

**Type consistency:** The icon key (`'plus-circle'`) is added to `PAGE_ICONS` in Task 1 and referenced in the seed in Task 6. The permission key (`'cashier.access'`) is referenced consistently across the seed update. The new route paths (`/cashier/booking`, `/cashier/booking-list`) match between the seed (Task 6) and the route probes (Task 8).

**Spec requirement that was deliberately scoped out:** The spec calls for a single new sidebar entry, not a fully new "Tables" feature (no Prisma `Table` model). The user explicitly opted to use the existing `Page` model + RBAC. The plan follows that — Task 1 + Tasks 6-7 add the sidebar entry, and nothing more.
