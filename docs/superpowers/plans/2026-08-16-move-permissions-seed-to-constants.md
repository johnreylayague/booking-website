# Move `lib/auth/permissions-seed.ts` into `constants/permissions.ts`

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fold the three remaining exports of `lib/auth/permissions-seed.ts` (`PERMISSION_DEFINITIONS`, `PermissionDefinition`, `ROLE_PERMISSION_KEYS`) into the existing `constants/permissions.ts`, then delete `lib/auth/permissions-seed.ts`. Single home for every permission-related constant in the project.

**Architecture:**

```
constants/
  permissions.ts         ← now owns EVERYTHING: typed runtime constants
                            (PERMISSIONS, PermissionString, permission(),
                             PermissionConstant) AND seed data
                            (PERMISSION_DEFINITIONS, PermissionDefinition,
                             ROLE_PERMISSION_KEYS)
  auth-permissions.ts    ← unchanged
lib/auth/
  permissions-seed.ts    ← DELETE
prisma/
  seed.ts                ← one-line import path update
```

`constants/permissions.ts` becomes the single home. The seed data (`PERMISSION_DEFINITIONS`, `ROLE_PERMISSION_KEYS`) lives next to the typed runtime constants (`PERMISSIONS`) that derive from it. One file to find permission-related constants; no sibling file needed.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Prisma.

**Spec:** This plan — informed by `constants/routes.ts:1-9` ("future constant files live as siblings in `constants/<topic>.ts`"). Since `permissions-seed.ts` exports are conceptually "permission data" (not a separate topic), they fold into the existing `permissions.ts` file rather than spawning a new sibling.

## Why a single file

The user asked for `constants/permissions.ts` to be the destination. Both sets of constants relate to permissions:
- `PERMISSION_DEFINITIONS` = the source of truth (resource/action/key triples)
- `PERMISSIONS` = the typed constants derived from those keys
- `ROLE_PERMISSION_KEYS` = which keys each role holds

They are different *kinds* of constants (raw seed data vs. typed runtime keys) but they describe the same domain. Co-locating them in one file makes the relationship obvious and avoids the reader jumping between `constants/permissions.ts` and `constants/permissions-seed.ts`.

The final file is ~208 lines — manageable in one read. Splitting later (e.g., into `permissions.runtime.ts` and `permissions.seed.ts` if it ever grows) is a follow-up if needed; YAGNI for now.

## Global Constraints

- **Naming:** keep the export names (`PERMISSION_DEFINITIONS`, `PermissionDefinition`, `ROLE_PERMISSION_KEYS`) — no rename, only relocation.
- **File layout:** no subfolders under `constants/`. Single destination file.
- **No behavior change.** The seed function in `prisma/seed.ts` iterates the same array; the constants resolve to the same values.
- **No schema or DB changes.** `auth_permission.key` rows stay byte-identical.
- **Atomic, focused commits** — one logical step per commit, per CLAUDE.md "Focused commits".

---

## File Structure

### Modified
- `constants/permissions.ts` — drop the `import type { PermissionDefinition } from '@/lib/auth/permissions-seed';` line (the type now lives in the same file) and append the three exports (`PERMISSION_DEFINITIONS`, `PermissionDefinition`, `ROLE_PERMISSION_KEYS`) verbatim from the current seed file.
- `prisma/seed.ts:4` — re-point import path from `../lib/auth/permissions-seed` → `../constants/permissions`.

### Deleted
- `lib/auth/permissions-seed.ts` — empty after the three exports move.

### Not modified (intentional)
- `constants/auth-permissions.ts` — unchanged.
- `prisma/seed.ts` body other than line 4 — unchanged.
- All other source files — already use the new `@/constants/permissions` path (consolidated in prior plan).
- `docs/**` — historical planning/handoff/spec docs reference the old path. Out of scope for this refactor.

---

## Affected Callers — Full Inventory

Live source-code importers of `@/lib/auth/permissions-seed`:

| File | Line | Current usage | New source |
| --- | --- | --- | --- |
| `constants/permissions.ts` | 11 | `import type { PermissionDefinition }` | (drop — same file) |
| `prisma/seed.ts` | 4 | `import { PERMISSION_DEFINITIONS, ROLE_PERMISSION_KEYS }` (relative `../lib/auth/permissions-seed`) | `../constants/permissions` |

After this plan, `prisma/seed.ts` is the only consumer of `PERMISSION_DEFINITIONS` and `ROLE_PERMISSION_KEYS`. Confirmed via grep across `services/`, `app/`, `actions/`, `data/`, `lib/`, `hooks/`, `components/`, `constants/`.

---

### Task 1: Fold seed exports into `constants/permissions.ts`

**Files:**
- Modify: `constants/permissions.ts`

**Interfaces:**
- Produces (new): `PERMISSION_DEFINITIONS`, `PermissionDefinition`, `ROLE_PERMISSION_KEYS` — same shapes as `lib/auth/permissions-seed.ts:5-117`

- [ ] **Step 1: Drop the cross-file type import**

Current line 11 in `constants/permissions.ts`:
```ts
import type { PermissionDefinition } from '@/lib/auth/permissions-seed';
```

Delete this line entirely. The `PermissionDefinition` type will be defined in the same file in Step 3.

- [ ] **Step 2: Add the new exports at the end of the file**

Append (after the current `export type PermissionConstant = ...;` line) the three exports, verbatim from `lib/auth/permissions-seed.ts:1-117`:

```ts
/**
 * Raw permission definitions — used by seed.ts to populate the Permission table.
 * Adding a new permission = add an entry here.
 */
export const PERMISSION_DEFINITIONS = [
  // users
  { resource: 'users', action: 'view', key: 'users.view' },
  { resource: 'users', action: 'create', key: 'users.create' },
  { resource: 'users', action: 'update', key: 'users.update' },
  { resource: 'users', action: 'delete', key: 'users.delete' },
  { resource: 'users', action: '*', key: 'users.*' },
  // bookings
  { resource: 'bookings', action: 'view', key: 'bookings.view' },
  { resource: 'bookings', action: 'create', key: 'bookings.create' },
  { resource: 'bookings', action: 'update', key: 'bookings.update' },
  { resource: 'bookings', action: 'delete', key: 'bookings.delete' },
  { resource: 'bookings', action: '*', key: 'bookings.*' },
  // availability (court availability, blocked slots, operating hours)
  { resource: 'availability', action: 'view', key: 'availability.view' },
  { resource: 'availability', action: 'update', key: 'availability.update' },
  { resource: 'availability', action: '*', key: 'availability.*' },
  // reports
  { resource: 'reports', action: 'view', key: 'reports.view' },
  // settings
  { resource: 'settings', action: 'view', key: 'settings.view' },
  { resource: 'settings', action: 'update', key: 'settings.update' },
  { resource: 'settings', action: '*', key: 'settings.*' },
  // reviews
  { resource: 'reviews', action: 'view', key: 'reviews.view' },
  { resource: 'reviews', action: 'create', key: 'reviews.create' },
  { resource: 'reviews', action: '*', key: 'reviews.*' },
  // customers
  { resource: 'customers', action: 'view', key: 'customers.view' },
  // profile
  { resource: 'profile', action: 'view', key: 'profile.view' },
  { resource: 'profile', action: 'update', key: 'profile.update' },
  // access (route guards — explicit)
  { resource: 'admin', action: 'access', key: 'admin.access' },
  { resource: 'staff', action: 'access', key: 'staff.access' },
  { resource: 'customers', action: 'access', key: 'customers.access' },
  { resource: 'cashier', action: 'access', key: 'cashier.access' },
  // rbac (managing roles/permissions/groups/users)
  { resource: 'rbac', action: 'view', key: 'rbac.view' },
  { resource: 'rbac', action: 'create', key: 'rbac.create' },
  { resource: 'rbac', action: 'update', key: 'rbac.update' },
  { resource: 'rbac', action: 'delete', key: 'rbac.delete' },
  { resource: 'rbac', action: '*', key: 'rbac.*' },
  // pages (per-page admin access — controls which admin pages a user can see)
  { resource: 'pages', action: 'courts', key: 'pages.courts' },
  { resource: 'pages', action: 'bookings', key: 'pages.bookings' },
  { resource: 'pages', action: 'availability', key: 'pages.availability' },
  { resource: 'pages', action: 'rbac', key: 'pages.rbac' },
  { resource: 'pages', action: 'venues', key: 'pages.venues' },
  { resource: 'pages', action: 'sport-types', key: 'pages.sport-types' },
  { resource: 'pages', action: '*', key: 'pages.*' },
  // pages — dedicated per-route permissions (one per page row).
  // Wildcard `pages.*` covers all of these, so existing role grants
  // for admin / super-admin continue to satisfy every page row.
  { resource: 'pages', action: 'home', key: 'pages.home' },
  { resource: 'pages', action: 'admin', key: 'pages.admin' },
  { resource: 'pages', action: 'admin.*', key: 'pages.admin.*' },
  { resource: 'pages', action: 'admin.availability', key: 'pages.admin.availability' },
  { resource: 'pages', action: 'admin.bookings', key: 'pages.admin.bookings' },
  { resource: 'pages', action: 'admin.courts', key: 'pages.admin.courts' },
  { resource: 'pages', action: 'admin.pages', key: 'pages.admin.pages' },
  { resource: 'pages', action: 'admin.rbac', key: 'pages.admin.rbac' },
  { resource: 'pages', action: 'customer', key: 'pages.customer' },
  { resource: 'pages', action: 'customer.*', key: 'pages.customer.*' },
  { resource: 'pages', action: 'customer.bookings', key: 'pages.customer.bookings' },
  { resource: 'pages', action: 'customer.checkout', key: 'pages.customer.checkout' },
  { resource: 'pages', action: 'staff', key: 'pages.staff' },
] as const;

export type PermissionDefinition = (typeof PERMISSION_DEFINITIONS)[number];

/**
 * Role → permission keys mapping for seed.
 * admin.access and staff.access are explicitly listed (not derived from role name).
 */
export const ROLE_PERMISSION_KEYS = {
  admin: [
    'users.*', 'bookings.*', 'settings.*',
    'reports.view', 'customers.view',
    'profile.view', 'profile.update',
    'admin.access', 'rbac.*', 'pages.*', 'pages.admin.*', 'pages.rbac', 'pages.venues', 'pages.sport-types',
    'availability.*',
  ],
  'super-admin': [
    // super-admin has all admin permissions PLUS future system permissions
    'users.*', 'bookings.*', 'settings.*',
    'reports.view', 'customers.view',
    'profile.view', 'profile.update',
    'admin.access', 'staff.access', 'rbac.*',
    'pages.admin.*', 'pages.staff', 'pages.venues', 'pages.sport-types',
    'availability.*',
  ],
  staff: [
    'customers.view',
    'bookings.view', 'bookings.update',
    'profile.view', 'profile.update',
    'staff.access',
    'pages.staff',
  ],
  cashier: [
    'cashier.access',
    'reports.view',
    'bookings.view', 'bookings.update',
    'profile.view', 'profile.update',
  ],
  customer: [
    'profile.view', 'profile.update',
    'bookings.create', 'bookings.view',
    'reviews.create', 'reviews.view',
    'customers.access',
    'pages.customer.*',
  ],
} as const;
```

- [ ] **Step 3: Verify the consolidated file has all 7 exports**

```bash
grep -nE "^export (const|type|function)" constants/permissions.ts
```

Expected: 7 lines, one per export, in this order:
1. `export type PermissionString = ...`
2. `export function permission(...)`
3. `export const PERMISSIONS = ...`
4. `export type PermissionConstant = ...`
5. `export const PERMISSION_DEFINITIONS = ...`
6. `export type PermissionDefinition = ...`
7. `export const ROLE_PERMISSION_KEYS = ...`

- [ ] **Step 4: Typecheck — additive, no errors expected**

`prisma/seed.ts:4` still imports from the old path at this point, so typecheck should still pass. The new exports don't shadow anything.

```bash
npx tsc --noEmit 2>&1 | head -10
```

Expected: zero errors.

- [ ] **Step 5: Commit**

```bash
git add constants/permissions.ts
git commit -m "feat(constants): fold PERMISSION_DEFINITIONS + ROLE_PERMISSION_KEYS into constants/permissions.ts"
```

---

### Task 2: Repoint `prisma/seed.ts` import

**Files:**
- Modify: `prisma/seed.ts:4`

- [ ] **Step 1: Update the import path**

Change:
```ts
import { PERMISSION_DEFINITIONS, ROLE_PERMISSION_KEYS } from '../lib/auth/permissions-seed';
```
to:
```ts
import { PERMISSION_DEFINITIONS, ROLE_PERMISSION_KEYS } from '../constants/permissions';
```

Do not modify any other line of this file.

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit 2>&1 | grep "prisma/seed"
```

Expected: no output.

- [ ] **Step 3: Commit**

```bash
git add prisma/seed.ts
git commit -m "refactor(prisma): point seed.ts at constants/permissions"
```

---

### Task 3: Delete `lib/auth/permissions-seed.ts`

**Files:**
- Delete: `lib/auth/permissions-seed.ts`

After Tasks 1-2, the three exports live in `constants/permissions.ts` and no live source file imports from `lib/auth/permissions-seed.ts`. The old file is redundant.

- [ ] **Step 1: Confirm no live source file still imports from `lib/auth/permissions-seed`**

```bash
grep -rn "from ['\"][^'\"]*lib/auth/permissions-seed['\"]" \
  services/ app/ actions/ data/ lib/ hooks/ components/ constants/ prisma/ 2>/dev/null
```

Expected: no output.

The historical references under `docs/` are out of scope (they describe how the system was implemented at the time those docs were written).

- [ ] **Step 2: Confirm the file exists and is safe to delete**

```bash
ls lib/auth/permissions-seed.ts
```

Expected: file exists.

- [ ] **Step 3: Delete the file**

```bash
git rm lib/auth/permissions-seed.ts
```

Pre-declared scope: only this one file is deleted. Do not delete any other file.

- [ ] **Step 4: Typecheck after deletion**

```bash
npx tsc --noEmit 2>&1 | head -10
```

Expected: zero errors.

- [ ] **Step 5: Commit**

```bash
git commit -m "refactor(lib/auth): delete permissions-seed.ts (folded into constants/permissions.ts)"
```

---

### Task 4: Final verification

- [ ] **Step 1: Full typecheck**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 2: Confirm only `constants/permissions.ts` owns the seed data**

```bash
grep -rE "PERMISSION_DEFINITIONS|ROLE_PERMISSION_KEYS" \
  services/ app/ actions/ data/ lib/ hooks/ components/ constants/ prisma/ 2>/dev/null \
  | grep -v "^constants/permissions.ts:" \
  | grep -v "^prisma/seed.ts:"
```

Expected: no output. The only matches outside `constants/permissions.ts` are imports inside `prisma/seed.ts`.

- [ ] **Step 3: Confirm no remaining reference to `@/lib/auth/permissions-seed` anywhere in source**

```bash
grep -rn "lib/auth/permissions-seed" \
  services/ app/ actions/ data/ lib/ hooks/ components/ constants/ prisma/ 2>/dev/null
```

Expected: no output.

- [ ] **Step 4: Byte-equivalent count of `PERMISSION_DEFINITIONS`**

```bash
grep -cE "^\s+\{ resource:" constants/permissions.ts
```

Expected: 50 (matches the count of entries in `PERMISSION_DEFINITIONS`).

- [ ] **Step 5: ESLint on the touched files**

```bash
npx eslint constants/permissions.ts prisma/seed.ts
```

Expected: zero errors.

- [ ] **Step 6: Build**

```bash
npm run build 2>&1 | tail -20
```

Expected: build succeeds.

- [ ] **Step 7: Prisma seed smoke (if a live DB is available)**

If the dev environment has a running MariaDB/MySQL:

```bash
npx prisma db seed 2>&1 | tail -20
```

Expected: the seed runs and creates the same `auth_permission` and `auth_role_permission` rows it did before the refactor. If no DB is available, skip with reason "infra unavailable" — the load-bearing confirmation is the typecheck + the byte-equivalent count check.

- [ ] **Step 8: Commit (only if Step 1-7 surfaced a fix)**

If any file needed a follow-up patch, commit it under `chore: address post-relocation fixes`. Otherwise skip — the work is already committed.

---

## Self-Review (against this plan)

**1. Spec coverage:**
- Move the three exports from `lib/auth/permissions-seed.ts` into `constants/permissions.ts` — Task 1 (drops cross-file import, appends the three exports verbatim).
- Re-point the 1 live source importer (`prisma/seed.ts:4`) — Task 2.
- Delete the now-empty `lib/auth/permissions-seed.ts` — Task 3.
- Verify with typecheck + grep + count + (optional) seed run — Task 4.

**2. Placeholder scan:** No "TBD", "TODO", "implement later" markers. Every step lists exact lines and exact replacements.

**3. Type consistency:**
- `PERMISSION_DEFINITIONS`, `PermissionDefinition`, `ROLE_PERMISSION_KEYS` are reproduced byte-for-byte from `lib/auth/permissions-seed.ts`.
- The self-referential type definition (drop the cross-file `import type`) is the only structural change — `PermissionDefinition` now originates in the same file.
- `prisma/seed.ts` continues to destructure the same two names — destructuring shape unchanged.
- Single destination file: `constants/permissions.ts`.

---

## Risks & Mitigations

| Risk | Mitigation |
| --- | --- |
| Byte drift in the copy | Task 1 Step 3 verifies the 7-export shape; Task 4 Step 4 confirms the 50-entry count. |
| A live source file still imports from the old path | Task 3 Step 1 greps all source dirs before deletion. Task 4 Step 3 confirms zero references after deletion. |
| File too large after merge (~208 lines) | The two sections are clearly separated by doc comments; reader can grep for the section they need. Splitting later is a follow-up if it grows further — YAGNI for now. |
| Prisma seed runtime breakage | Task 4 Step 7 runs the seed against a live DB if available. If infra is missing, surface as SKIPPED — typecheck + byte-equivalent count are the load-bearing static checks. |
| Historical doc references to `lib/auth/permissions-seed.ts` | Out of scope per CLAUDE.md "Source of Truth" rules (docs are snapshots, not auto-updated). No action. |