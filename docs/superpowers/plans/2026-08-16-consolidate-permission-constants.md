# Consolidate Permission Constants to constants/ Folder

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the typed permission constants (`PERMISSIONS`, `PermissionString`, `permission()`) out of `lib/auth/permissions-seed.ts` and into the `constants/` folder, then remove every redundant service-local `*_KEYS` object that hardcodes the same strings a second time. Single source of truth lives in `constants/`.

**Architecture:**

```
constants/
  auth-permissions.ts        ← keeps AUTH_PERMISSIONS (route access gates)
  permissions.ts             ← NEW: PERMISSIONS, PermissionString, permission()
lib/auth/
  permissions-seed.ts        ← keeps only PERMISSION_DEFINITIONS + ROLE_PERMISSION_KEYS
                                (these are seed data, not runtime constants)
services/
  booking-service.ts         ← drops BOOKING_KEYS + CASHIER_KEYS, uses PERMISSIONS.*
  review-service.ts          ← drops REVIEW_KEYS, uses PERMISSIONS.*
  page-service.ts            ← drops PAGE_KEYS, uses PERMISSIONS.*
  availability-service.ts    ← drops AVAILABILITY_KEYS, uses PERMISSIONS.*
```

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Prisma, no runtime changes.

**Spec:** This plan — informed by the constants convention documented in `constants/routes.ts:1-9` ("future constant files live as siblings in `constants/<topic>.ts`").

## Why this consolidation

Three independent definitions of the same permission keys exist today:

| Definition | Location | Purpose |
| --- | --- | --- |
| `PERMISSIONS.*` | `lib/auth/permissions-seed.ts:104-165` | Typed constants — what we want to keep |
| `AUTH_PERMISSIONS.*` | `constants/auth-permissions.ts:7-12` | Subset for route-access checks (admin/staff/cashier/customer access) |
| `*_KEYS.*` in 5 service files | `services/booking-service.ts:54-64`, `:214-217`; `services/review-service.ts:8-11`; `services/page-service.ts:39-42`; `services/availability-service.ts:23-25` | Hand-rolled duplicates of `PERMISSIONS.*` strings |

Every duplicate is a drift risk: rename a key in `PERMISSIONS` and the service-local copy silently keeps the old name. The plan removes all duplicates and routes every consumer through one location.

## Global Constraints

- **Naming:** keep existing constant names (`PERMISSIONS`, `PermissionString`, `permission()`) — no rename, only relocation.
- **File layout:** no subfolders under `constants/` (per `constants/routes.ts:1-9` convention).
- **Imports:** prefer `'@/constants/permissions'` over `'@/lib/auth/permissions-seed'` for `PERMISSIONS` / `PermissionString` / `permission()`. The seed file keeps its own internal `PERMISSION_DEFINITIONS` / `ROLE_PERMISSION_KEYS` and re-exports them only for `prisma/seed.ts`.
- **No behavior change.** All `requirePermission(...)` calls receive the same string they received before — only the source of the string changes.
- **No schema or DB changes.** `auth_permission.key` rows stay byte-identical.
- **Atomic, focused commits** — one logical step per commit, per CLAUDE.md "Focused commits".

---

## File Structure

### Created
- `constants/permissions.ts` — home of `PERMISSIONS`, `PermissionString`, `permission()`

### Modified
- `lib/auth/permissions-seed.ts` — drops `PERMISSIONS` / `PermissionString` / `permission()`; keeps `PERMISSION_DEFINITIONS` + `ROLE_PERMISSION_KEYS` + `PermissionDefinition` type
- `constants/auth-permissions.ts` — re-point import from `@/lib/auth/permissions-seed` to `@/constants/permissions`
- `services/booking-service.ts` — drop `BOOKING_KEYS` + `CASHIER_KEYS`; replace call sites with `PERMISSIONS.*` / `AUTH_PERMISSIONS.ADMIN_ACCESS`
- `services/review-service.ts` — drop `REVIEW_KEYS`; replace call sites with `PERMISSIONS.*`
- `services/page-service.ts` — drop `PAGE_KEYS`; replace call sites with `PERMISSIONS.*`
- `services/availability-service.ts` — drop `AVAILABILITY_KEYS`; replace call sites with `PERMISSIONS.*`
- `services/permission-service.ts` — re-point import
- `services/admin-rbac-service.ts` — re-point import
- `services/cashier-pos-service.ts` — re-point import
- `services/report-service.ts` — re-point import
- `services/auth-service.ts` — no change needed (already imports `AUTH_PERMISSIONS` from constants)
- `data/permissions-dto.ts` — re-point import
- `data/dto-helpers.ts` — re-point import
- `actions/auth-actions.ts` — re-point imports
- `actions/rbac/rbac-read.ts` — re-point import
- `actions/rbac/role-actions.ts` — re-point import
- `actions/rbac/user-rbac-actions.ts` — re-point import
- `actions/rbac/group-actions.ts` — re-point import
- `actions/rbac/permission-actions.ts` — re-point import
- `actions/rbac/page-actions.ts` — re-point import
- `lib/auth/rbac-policy.ts` — re-point internal import from `./permissions-seed` to `@/constants/permissions`

### Not modified (intentional)
- `prisma/seed.ts` — uses `permissionIdByKey.get('admin.access')` style key lookups, not typed constants. Already backed by `PERMISSION_DEFINITIONS` in seed file; out of scope.
- `app/(protected)/layout.tsx` — uses `AUTH_PERMISSIONS.*` from constants already.
- `app/(public)/auth/layout.tsx` — uses `AUTH_PERMISSIONS.*` + `PROTECTED_PREFIXES` from constants already.
- `docs/**` — historical planning docs; not source.
- `tests/**` — none reference permission string literals or imports from `permissions-seed`.

---

## Affected Callers — Full Inventory

17 source files import `PERMISSIONS` / `PermissionString` from `@/lib/auth/permissions-seed` today (19 import lines — `page-service.ts` and `auth-actions.ts` each have two). All are listed below.

### Type/value importers of `PERMISSIONS` from `@/lib/auth/permissions-seed`

| File | Line | Current usage | New source |
| --- | --- | --- | --- |
| `constants/auth-permissions.ts` | 1 | `import type { PermissionString }` | `@/constants/permissions` |
| `actions/auth-actions.ts` | 23-24 | `PERMISSIONS`, `PermissionString` | `@/constants/permissions` |
| `services/review-service.ts` | 6 | `PermissionString` (now unused after `REVIEW_KEYS` removal) | `@/constants/permissions` |
| `services/report-service.ts` | 4 | `PERMISSIONS` | `@/constants/permissions` |
| `services/permission-service.ts` | 6 | `PermissionString` | `@/constants/permissions` |
| `services/page-service.ts` | 20-21 | `PermissionString`, `PERMISSIONS` | `@/constants/permissions` |
| `data/permissions-dto.ts` | 3 | `PermissionString` | `@/constants/permissions` |
| `actions/rbac/user-rbac-actions.ts` | 6 | `PERMISSIONS` | `@/constants/permissions` |
| `actions/rbac/role-actions.ts` | 7 | `PERMISSIONS` | `@/constants/permissions` |
| `actions/rbac/rbac-read.ts` | 4 | `PERMISSIONS` | `@/constants/permissions` |
| `data/dto-helpers.ts` | 9 | `PermissionString` | `@/constants/permissions` |
| `actions/rbac/permission-actions.ts` | 7 | `PERMISSIONS` | `@/constants/permissions` |
| `actions/rbac/page-actions.ts` | 7 | `PERMISSIONS` | `@/constants/permissions` |
| `services/cashier-pos-service.ts` | 5 | `PERMISSIONS` | `@/constants/permissions` |
| `actions/rbac/group-actions.ts` | 7 | `PERMISSIONS` | `@/constants/permissions` |
| `services/booking-service.ts` | 39 | `PermissionString` (now unused after `BOOKING_KEYS`/`CASHIER_KEYS` removal) | `@/constants/permissions` |
| `services/admin-rbac-service.ts` | 2 | `PERMISSIONS` | `@/constants/permissions` |
| `lib/auth/rbac-policy.ts` | 3 (internal `./permissions-seed`) | `PERMISSIONS`, `PermissionString` | `@/constants/permissions` (internal import becomes external; consider keep file-local alias to avoid `'@'` alias inside `lib/`) |

**Note on `lib/auth/rbac-policy.ts:3`:** the file currently uses a relative import `./permissions-seed`. Switching to `@/constants/permissions` introduces an `@/` alias inside `lib/`. Acceptable — `data/dto-helpers.ts:9` already does the same. Alternatively, leave the relative import and let the seed file re-export `PERMISSIONS`/`PermissionString` from the new location. Task 1 picks the re-export path to avoid breaking the convention of `lib/*` using relative imports.

### Call sites of `*_KEYS` to replace

| Old call | New call |
| --- | --- |
| `requirePermission(BOOKING_KEYS.view)` (`booking-service.ts:74, 80`) | `requirePermission(PERMISSIONS.BOOKINGS_VIEW)` |
| `requirePermission(BOOKING_KEYS.create)` (`:379`) | `requirePermission(PERMISSIONS.BOOKINGS_CREATE)` |
| `requirePermission(BOOKING_KEYS.update)` (`:516`) | `requirePermission(PERMISSIONS.BOOKINGS_UPDATE)` |
| `requirePermission(BOOKING_KEYS.admin)` (`:87, 132`) | `requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS)` |
| `requirePermission(CASHIER_KEYS.view)` (`:261, 331, 359`) | `requirePermission(PERMISSIONS.BOOKINGS_VIEW)` |
| `requirePermission(CASHIER_KEYS.update)` (`:553, 594`) | `requirePermission(PERMISSIONS.BOOKINGS_UPDATE)` |
| `requirePermission(REVIEW_KEYS.view)` (none — only used in `REVIEW_KEYS.create`) | n/a |
| `requirePermission(REVIEW_KEYS.create)` (`review-service.ts:24`) | `requirePermission(PERMISSIONS.REVIEWS_CREATE)` |
| `requirePermission(PAGE_KEYS.adminAll)` (`page-service.ts:141, 154`) | `requirePermission(PERMISSIONS.PAGES_ALL)` |
| `requirePermission(PAGE_KEYS.rbacAll)` (`page-service.ts:173`) | `requirePermission(PERMISSIONS.RBAC_ALL)` |
| `requirePermission(AVAILABILITY_KEYS.admin)` (`availability-service.ts:33, 42, 56, 70`) | `requirePermission(PERMISSIONS.AVAILABILITY_ALL)` |

### Dynamic permission keys (NOT hardcoded — leave alone)

These cast dynamic DB values to `PermissionString`. They don't define permissions; they use the type. Must be updated to import `PermissionString` from the new location.

- `services/page-service.ts:96` — `page.requiredPermissionKey as PermissionString`
- `services/page-service.ts:133` — `p.requiredPermissionKey as PermissionString`
- `lib/auth/rbac-policy.ts:159` — `rp.permission.key as PermissionString`
- `data/dto-helpers.ts:90` — `${parts.slice(0, i).join('.')}.*` as PermissionString
- `data/permissions-dto.ts:66, 74` — `rp.permission.key as PermissionString`

These are import-path updates only — no logic change.

---

### Task 1: Create `constants/permissions.ts`

**Files:**
- Create: `constants/permissions.ts`
- Modify: `lib/auth/permissions-seed.ts` (drop the three exports)

**Interfaces:**
- Produces: `PERMISSIONS`, `PermissionString`, `permission()` — same shapes as today

- [ ] **Step 1: Write the new file**

```ts
import type { PermissionDefinition } from '@/lib/auth/permissions-seed';

/**
 * Typed permission string, e.g. "users.delete"
 * Use permission() helper for one-off construction, or use PERMISSIONS constants.
 */
export type PermissionString = PermissionDefinition['key'];

/**
 * Helper to create a type-safe permission string.
 * Use for one-off permissions not covered by constants.
 *
 * @example
 * permission('users', 'delete')  // → "users.delete"
 */
export function permission(
  resource: PermissionDefinition['resource'],
  action: PermissionDefinition['action']
): PermissionString {
  return `${resource}.${action}` as PermissionString;
}

/**
 * Typed permission constants — use these instead of string literals.
 * Eliminates typos and provides autocomplete.
 *
 * @example
 * requireActionPermission(PERMISSIONS.USERS_DELETE)
 * hasPermission(perms, PERMISSIONS.BOOKINGS_VIEW)
 */
export const PERMISSIONS = {
  USERS_VIEW: 'users.view' as PermissionString,
  USERS_CREATE: 'users.create' as PermissionString,
  USERS_UPDATE: 'users.update' as PermissionString,
  USERS_DELETE: 'users.delete' as PermissionString,
  USERS_ALL: 'users.*' as PermissionString,

  BOOKINGS_VIEW: 'bookings.view' as PermissionString,
  BOOKINGS_CREATE: 'bookings.create' as PermissionString,
  BOOKINGS_UPDATE: 'bookings.update' as PermissionString,
  BOOKINGS_DELETE: 'bookings.delete' as PermissionString,
  BOOKINGS_ALL: 'bookings.*' as PermissionString,

  AVAILABILITY_VIEW: 'availability.view' as PermissionString,
  AVAILABILITY_UPDATE: 'availability.update' as PermissionString,
  AVAILABILITY_ALL: 'availability.*' as PermissionString,

  REPORTS_VIEW: 'reports.view' as PermissionString,

  SETTINGS_VIEW: 'settings.view' as PermissionString,
  SETTINGS_UPDATE: 'settings.update' as PermissionString,
  SETTINGS_ALL: 'settings.*' as PermissionString,

  REVIEWS_VIEW: 'reviews.view' as PermissionString,
  REVIEWS_CREATE: 'reviews.create' as PermissionString,
  REVIEWS_ALL: 'reviews.*' as PermissionString,

  CUSTOMERS_VIEW: 'customers.view' as PermissionString,

  PROFILE_VIEW: 'profile.view' as PermissionString,
  PROFILE_UPDATE: 'profile.update' as PermissionString,

  ADMIN_ACCESS: 'admin.access' as PermissionString,
  STAFF_ACCESS: 'staff.access' as PermissionString,
  CASHIER_ACCESS: 'cashier.access' as PermissionString,
  CUSTOMER_ACCESS: 'customers.access' as PermissionString,

  RBAC_VIEW: 'rbac.view' as PermissionString,
  RBAC_CREATE: 'rbac.create' as PermissionString,
  RBAC_UPDATE: 'rbac.update' as PermissionString,
  RBAC_DELETE: 'rbac.delete' as PermissionString,
  RBAC_ALL: 'rbac.*' as PermissionString,

  PAGES_COURTS: 'pages.courts' as PermissionString,
  PAGES_BOOKINGS: 'pages.bookings' as PermissionString,
  PAGES_AVAILABILITY: 'pages.availability' as PermissionString,
  PAGES_RBAC: 'pages.rbac' as PermissionString,
  PAGES_VENUES: 'pages.venues' as PermissionString,
  PAGES_SPORT_TYPES: 'pages.sport-types' as PermissionString,
  PAGES_ALL: 'pages.*' as PermissionString,
  PAGES_HOME: 'pages.home' as PermissionString,
  PAGES_ADMIN: 'pages.admin' as PermissionString,
  PAGES_ADMIN_AVAILABILITY: 'pages.admin.availability' as PermissionString,
  PAGES_ADMIN_BOOKINGS: 'pages.admin.bookings' as PermissionString,
  PAGES_ADMIN_COURTS: 'pages.admin.courts' as PermissionString,
  PAGES_ADMIN_PAGES: 'pages.admin.pages' as PermissionString,
  PAGES_ADMIN_RBAC: 'pages.admin.rbac' as PermissionString,
  PAGES_CUSTOMER: 'pages.customer' as PermissionString,
  PAGES_CUSTOMER_BOOKINGS: 'pages.customer.bookings' as PermissionString,
  PAGES_CUSTOMER_CHECKOUT: 'pages.customer.checkout' as PermissionString,
  PAGES_STAFF: 'pages.staff' as PermissionString,
} as const;

export type PermissionConstant = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
```

- [ ] **Step 2: Verify shape parity with current `permissions-seed.ts`**

Run a side-by-side diff (visual check):

```bash
diff <(grep -E "^\s+(USERS|BOOKINGS|AVAILABILITY|REPORTS|SETTINGS|REVIEWS|CUSTOMERS|PROFILE|ADMIN|STAFF|CASHIER|CUSTOMER|RBAC|PAGES)_[A-Z_]+:" lib/auth/permissions-seed.ts) \
     <(grep -E "^\s+(USERS|BOOKINGS|AVAILABILITY|REPORTS|SETTINGS|REVIEWS|CUSTOMERS|PROFILE|ADMIN|STAFF|CASHIER|CUSTOMER|RBAC|PAGES)_[A-Z_]+:" constants/permissions.ts)
```

Expected: no diff (every key/value pair matches).

- [ ] **Step 3: Commit**

```bash
git add constants/permissions.ts
git commit -m "feat(constants): add permissions.ts as home for PERMISSIONS, PermissionString, permission()"
```

---

### Task 2: Strip `permissions-seed.ts` down to seed-only exports

**Files:**
- Modify: `lib/auth/permissions-seed.ts`

**Interfaces:**
- Removes: `PermissionString`, `permission()`, `PERMISSIONS`, `PermissionConstant`
- Keeps: `PERMISSION_DEFINITIONS`, `PermissionDefinition`, `ROLE_PERMISSION_KEYS`

- [ ] **Step 1: Delete the three exports from `lib/auth/permissions-seed.ts`**

In `lib/auth/permissions-seed.ts`:
- Delete lines 76-94 (the `PermissionString` type and the `permission()` helper).
- Delete lines 96-167 (the entire `PERMISSIONS` const and `PermissionConstant` type).

Keep lines 1-72 (`PERMISSION_DEFINITIONS` + `PermissionDefinition`) and lines 169-210 (`ROLE_PERMISSION_KEYS`) unchanged.

The resulting file top-of-file comment ("Adding a new permission = add an entry here.") should remain accurate — `PERMISSION_DEFINITIONS` is the canonical seed list.

- [ ] **Step 2: Run typecheck to find broken importers**

```bash
npx tsc --noEmit 2>&1 | head -100
```

Expected: a list of errors in every file that imported `PERMISSIONS` / `PermissionString` / `permission()` from `@/lib/auth/permissions-seed`. Do not fix yet — Tasks 3-6 update them.

- [ ] **Step 3: Commit (do not push — errors are expected at this checkpoint)**

```bash
git add lib/auth/permissions-seed.ts
git commit -m "refactor(permissions-seed): drop PERMISSIONS/PermissionString/permission() (moved to constants/permissions)"
```

---

### Task 3: Repoint `constants/auth-permissions.ts`

**Files:**
- Modify: `constants/auth-permissions.ts:1`

- [ ] **Step 1: Update the import path**

Change `import type { PermissionString } from '@/lib/auth/permissions-seed';` → `import type { PermissionString } from '@/constants/permissions';`.

- [ ] **Step 2: Run typecheck — expect this file's errors to disappear**

```bash
npx tsc --noEmit 2>&1 | grep "constants/auth-permissions"
```

Expected: no output.

- [ ] **Step 3: Commit**

```bash
git add constants/auth-permissions.ts
git commit -m "refactor(constants): point auth-permissions at new permissions location"
```

---

### Task 4: Repoint type-only importers (5 files)

**Files:**
- Modify: `lib/auth/rbac-policy.ts:3`
- Modify: `services/permission-service.ts:6`
- Modify: `data/permissions-dto.ts:3`
- Modify: `data/dto-helpers.ts:9`

`lib/auth/rbac-policy.ts` uses a relative import today (`./permissions-seed`); keep it relative but re-point:

- [ ] **Step 1: Update `lib/auth/rbac-policy.ts`**

Change `import { PERMISSIONS, type PermissionString } from './permissions-seed';` → keep the `PermissionString` import path to `'./permissions-seed'` only if `permissions-seed.ts` continues to re-export `PermissionString` (it doesn't after Task 2 — switch the path):

```ts
import { PERMISSIONS, type PermissionString } from '@/constants/permissions';
```

(Acceptable: `lib/*` may import from `@/constants/*`; see `data/dto-helpers.ts:9` precedent.)

- [ ] **Step 2: Update `services/permission-service.ts:6`**

Change `import type { PermissionString } from '@/lib/auth/permissions-seed';` → `import type { PermissionString } from '@/constants/permissions';`.

- [ ] **Step 3: Update `data/permissions-dto.ts:3`**

Change `import type { PermissionString } from '@/lib/auth/permissions-seed';` → `import type { PermissionString } from '@/constants/permissions';`.

- [ ] **Step 4: Update `data/dto-helpers.ts:9`**

Change `import type { PermissionString } from '@/lib/auth/permissions-seed';` → `import type { PermissionString } from '@/constants/permissions';`.

- [ ] **Step 5: Typecheck**

```bash
npx tsc --noEmit 2>&1 | grep -E "(rbac-policy|permission-service|permissions-dto|dto-helpers)"
```

Expected: no output.

- [ ] **Step 6: Commit**

```bash
git add lib/auth/rbac-policy.ts services/permission-service.ts data/permissions-dto.ts data/dto-helpers.ts
git commit -m "refactor: point 4 files at constants/permissions (type-only imports)"
```

---

### Task 5: Repoint `PERMISSIONS` importers in services and actions (13 files)

**Files:**
- Modify: `services/booking-service.ts:39`
- Modify: `services/page-service.ts:20-21`
- Modify: `services/review-service.ts:6`
- Modify: `services/admin-rbac-service.ts:2`
- Modify: `services/cashier-pos-service.ts:5`
- Modify: `services/report-service.ts:4`
- Modify: `actions/auth-actions.ts:23-24`
- Modify: `actions/rbac/rbac-read.ts:4`
- Modify: `actions/rbac/role-actions.ts:7`
- Modify: `actions/rbac/user-rbac-actions.ts:6`
- Modify: `actions/rbac/group-actions.ts:7`
- Modify: `actions/rbac/permission-actions.ts:7`
- Modify: `actions/rbac/page-actions.ts:7`

For each file, change `from '@/lib/auth/permissions-seed'` → `from '@/constants/permissions'` on the relevant `PERMISSIONS` / `PermissionString` import line(s).

- [ ] **Step 1: Update `services/booking-service.ts:39`**

```ts
// before
import type { PermissionString } from '@/lib/auth/permissions-seed';
// after
import type { PermissionString } from '@/constants/permissions';
```

- [ ] **Step 2: Update `services/page-service.ts:20-21`**

Change both lines from `@/lib/auth/permissions-seed` → `@/constants/permissions`.

- [ ] **Step 3: Update `services/review-service.ts:6`**

Change line 6 from `@/lib/auth/permissions-seed` → `@/constants/permissions`.

- [ ] **Step 4: Update `services/admin-rbac-service.ts:2`**

Change line 2 from `@/lib/auth/permissions-seed` → `@/constants/permissions`.

- [ ] **Step 5: Update `services/cashier-pos-service.ts:5`**

Change line 5 from `@/lib/auth/permissions-seed` → `@/constants/permissions`.

- [ ] **Step 6: Update `services/report-service.ts:4`**

Change line 4 from `@/lib/auth/permissions-seed` → `@/constants/permissions`.

- [ ] **Step 7: Update `actions/auth-actions.ts:23-24`**

Change both lines from `@/lib/auth/permissions-seed` → `@/constants/permissions`.

- [ ] **Step 8: Update the 6 RBAC action files**

For each of `actions/rbac/{rbac-read,role-actions,user-rbac-actions,group-actions,permission-actions,page-actions}.ts`, change the `import { PERMISSIONS }` line to point at `@/constants/permissions`.

- [ ] **Step 9: Typecheck**

```bash
npx tsc --noEmit 2>&1 | grep -E "permissions-seed"
```

Expected: no output. (Only TypeScript "cannot find module" or unresolved-import errors should remain, and they should all reference the moved exports.)

- [ ] **Step 10: Commit**

```bash
git add services/booking-service.ts services/page-service.ts services/review-service.ts \
        services/admin-rbac-service.ts services/cashier-pos-service.ts services/report-service.ts \
        actions/auth-actions.ts \
        actions/rbac/rbac-read.ts actions/rbac/role-actions.ts actions/rbac/user-rbac-actions.ts \
        actions/rbac/group-actions.ts actions/rbac/permission-actions.ts actions/rbac/page-actions.ts
git commit -m "refactor: repoint 13 services+actions at constants/permissions"
```

---

### Task 6: Remove redundant service-local `*_KEYS` and switch call sites

This is the heart of the consolidation: delete the 5 hand-rolled `*_KEYS` objects and update every call site to use `PERMISSIONS.*` (or `AUTH_PERMISSIONS.ADMIN_ACCESS` where the key crosses domains).

**Files:**
- Modify: `services/booking-service.ts`
- Modify: `services/review-service.ts`
- Modify: `services/page-service.ts`
- Modify: `services/availability-service.ts`

#### Subtask 6.1: `services/booking-service.ts`

Drop `BOOKING_KEYS` (lines 54-64) and `CASHIER_KEYS` (lines 214-217). Also drop the `PermissionString` type import (line 39) — no longer needed once both key objects are gone.

Replace each call site:

| Line | Before | After |
| --- | --- | --- |
| 74 | `requirePermission(BOOKING_KEYS.view)` | `requirePermission(PERMISSIONS.BOOKINGS_VIEW)` |
| 80 | `requirePermission(BOOKING_KEYS.view)` | `requirePermission(PERMISSIONS.BOOKINGS_VIEW)` |
| 87 | `requirePermission(BOOKING_KEYS.admin)` | `requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS)` |
| 132 | `requirePermission(BOOKING_KEYS.admin)` | `requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS)` |
| 261 | `requirePermission(CASHIER_KEYS.view)` | `requirePermission(PERMISSIONS.BOOKINGS_VIEW)` |
| 331 | `requirePermission(CASHIER_KEYS.view)` | `requirePermission(PERMISSIONS.BOOKINGS_VIEW)` |
| 359 | `requirePermission(CASHIER_KEYS.view)` | `requirePermission(PERMISSIONS.BOOKINGS_VIEW)` |
| 379 | `requirePermission(BOOKING_KEYS.create)` | `requirePermission(PERMISSIONS.BOOKINGS_CREATE)` |
| 516 | `requirePermission(BOOKING_KEYS.update)` | `requirePermission(PERMISSIONS.BOOKINGS_UPDATE)` |
| 553 | `requirePermission(CASHIER_KEYS.update)` | `requirePermission(PERMISSIONS.BOOKINGS_UPDATE)` |
| 594 | `requirePermission(CASHIER_KEYS.update)` | `requirePermission(PERMISSIONS.BOOKINGS_UPDATE)` |

Add the imports `PERMISSIONS` from `@/constants/permissions` and `AUTH_PERMISSIONS` from `@/constants/auth-permissions`. Drop the `PermissionString` type import.

The comment block at lines 50-63 (`Permission keys. Keep these in sync with…`) should be removed because the keys no longer live in this file. Replace with a short note: "Permission keys come from `@/constants/permissions` — see `PERMISSIONS.BOOKINGS_*`."

#### Subtask 6.2: `services/review-service.ts`

Drop `REVIEW_KEYS` (lines 8-11). Replace `REVIEW_KEYS.create` (line 24) with `PERMISSIONS.REVIEWS_CREATE`. Drop the now-unused `PermissionString` type import. Add `PERMISSIONS` from `@/constants/permissions`.

#### Subtask 6.3: `services/page-service.ts`

Drop `PAGE_KEYS` (lines 39-42). Replace:
- line 141 `PAGE_KEYS.adminAll` → `PERMISSIONS.PAGES_ALL`
- line 154 `PAGE_KEYS.adminAll` → `PERMISSIONS.PAGES_ALL`
- line 173 `PAGE_KEYS.rbacAll` → `PERMISSIONS.RBAC_ALL`

`PERMISSIONS` is already imported on line 21; the `PermissionString` type import on line 20 stays (still used for the dynamic cast at lines 96, 133). Comment block at lines 36-42 should be updated: drop the "Permission keys. Keep these in sync…" note.

#### Subtask 6.4: `services/availability-service.ts`

Drop `AVAILABILITY_KEYS` (lines 23-25) and the "Permission keys…" comment block (lines 20-22). Add `PERMISSIONS` import from `@/constants/permissions`. Replace all 4 `AVAILABILITY_KEYS.admin` calls (lines 33, 42, 56, 70) with `PERMISSIONS.AVAILABILITY_ALL`.

- [ ] **Step 1: Apply all four file edits**

Use the Edit tool with the exact `old_string` from each file's `*_KEYS` block and the corresponding replacement per the table above.

- [ ] **Step 2: Verify no `*_KEYS` references remain**

```bash
grep -rE "BOOKING_KEYS|CASHIER_KEYS|REVIEW_KEYS|PAGE_KEYS|AVAILABILITY_KEYS" \
  services/ app/ actions/ data/ lib/ hooks/ components/ constants/ 2>/dev/null
```

Expected: no matches in source. (Doc/handoff `*.md` files in `docs/` are historical and out of scope.)

- [ ] **Step 3: Typecheck**

```bash
npx tsc --noEmit 2>&1 | head -40
```

Expected: no errors. If any service now references an undefined name (e.g., missed a `PERMISSIONS` import), fix and re-run.

- [ ] **Step 4: ESLint**

```bash
npx eslint services/booking-service.ts services/review-service.ts \
         services/page-service.ts services/availability-service.ts
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add services/booking-service.ts services/review-service.ts \
        services/page-service.ts services/availability-service.ts
git commit -m "refactor(services): drop *_KEYS duplicates, use PERMISSIONS.* and AUTH_PERMISSIONS.*"
```

---

### Task 7: Final verification

- [ ] **Step 1: Full typecheck**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 2: Full lint**

```bash
npx eslint .
```

Expected: zero errors.

- [ ] **Step 3: Confirm no stale imports remain**

```bash
grep -rn "from '@/lib/auth/permissions-seed'" \
  services/ app/ actions/ data/ lib/ hooks/ components/ constants/ \
  | grep -E "PERMISSIONS|PermissionString|permission\("
```

Expected: no matches. (`PERMISSION_DEFINITIONS` and `ROLE_PERMISSION_KEYS` may still be imported by `prisma/seed.ts` — that's correct, they're seed data.)

- [ ] **Step 4: Confirm constant strings stayed identical**

```bash
grep -E "^\s+(USERS|BOOKINGS|AVAILABILITY|REPORTS|SETTINGS|REVIEWS|CUSTOMERS|PROFILE|ADMIN|STAFF|CASHIER|CUSTOMER|RBAC|PAGES)_[A-Z_]+:" \
  constants/permissions.ts | wc -l
```

Expected: 50 (matches the count from `lib/auth/permissions-seed.ts:104-165`: 5 users + 5 bookings + 3 availability + 1 reports + 3 settings + 3 reviews + 1 customers + 2 profile + 4 access + 5 rbac + 18 pages = 50).

- [ ] **Step 5: Build**

```bash
npm run build
```

Expected: build succeeds.

- [ ] **Step 6: Run the most relevant unit tests**

```bash
npx playwright test tests/admin-dashboard-permission.spec.ts tests/admin-rbac-crud.spec.ts tests/admin-navigation.spec.ts tests/auth-protected-redirects.spec.ts
```

Expected: all pass. These cover the permission-gated surfaces affected by the refactor.

- [ ] **Step 7: Commit (only if Step 1-6 surfaced a fix)**

If any file needed a follow-up patch, commit it under `chore: address post-consolidation fixes`. Otherwise skip — the work is already committed.

---

## Self-Review (against this plan)

**1. Spec coverage:** All five local `*_KEYS` objects are removed (Task 6). Every import of `PERMISSIONS` / `PermissionString` from `permissions-seed.ts` is re-pointed (Tasks 4-5). The single consumer of `permission()` is the deleted type — no callers to update.

**2. Placeholder scan:** No "TBD", "fill in", or "implement later" markers. Every step lists exact lines and exact replacements.

**3. Type consistency:**
- `PermissionString` is defined in `constants/permissions.ts` and re-imported by every consumer — names match.
- `PERMISSIONS.*` keys are unchanged; only the source file moves.
- `BOOKING_KEYS.admin` mapped to `AUTH_PERMISSIONS.ADMIN_ACCESS` (not `PERMISSIONS.ADMIN_ACCESS`) — the latter does not exist; the former is the correct domain constant because the call gates `/admin`-scoped services, not "admin role" in general.

---

## Risks & Mitigations

| Risk | Mitigation |
| --- | --- |
| Renaming or dropping a key accidentally during the move | Step 2 of Task 1 runs a diff to confirm byte-for-byte parity of every `PERMISSIONS.*` value. |
| A test file imports from the old path | Step 3 of Task 7 greps all source dirs for stale imports. If any surface, add to Task 5's import-update list. |
| The `docs/notes/admin-route-trace.md` doc references the old path | Out of scope — historical planning doc, not source. |
| Circular import between `constants/permissions.ts` and `lib/auth/permissions-seed.ts` | `constants/permissions.ts` imports the type `PermissionDefinition` (type-only). `lib/auth/permissions-seed.ts` no longer imports anything from `constants/permissions`. No runtime cycle. |
| `prisma/seed.ts` references `PERMISSION_DEFINITIONS` (still in seed file) | Seed file unchanged; `PERMISSION_DEFINITIONS` still exported from `lib/auth/permissions-seed.ts`. Verified by Step 3 of Task 7. |