# Inline Permission Seed Data into `prisma/seed.ts`

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move `PERMISSION_DEFINITIONS`, `PermissionDefinition`, and `ROLE_PERMISSION_KEYS` out of `constants/permissions.ts` and into `prisma/seed.ts` (the only file that consumes them). Co-locates seed data with its single consumer.

**Architecture:**

```
constants/permissions.ts                prisma/seed.ts
  - PermissionString (type)               - PERMISSION_DEFINITIONS (data)
  - permission() (helper)                 - PermissionDefinition (type)
  - PERMISSIONS (typed constants)         - ROLE_PERMISSION_KEYS (data)
  - PermissionConstant (type)             - (existing seed code)
```

`constants/permissions.ts` keeps the runtime typed constants. `prisma/seed.ts` becomes self-sufficient: it owns the seed data it iterates over, with zero imports from `constants/`. `PermissionDefinition` (used by `permission()` and `PERMISSIONS` via `PermissionString`) is imported as a **type** from `prisma/seed.ts` — type-only import is erased at runtime, so no runtime coupling between app code and the seed file.

**Tech Stack:** Next.js 16, TypeScript strict, Prisma.

**Spec:** This plan — driven by user feedback:
1. The user confirmed seed data is not runtime code (single consumer: `prisma/seed.ts`).
2. Therefore seed data should live next to its consumer, not in `constants/`.
3. Prior planning: the user first chose "put it back in `lib/auth/permissions-seed.ts`" (revert plan, written, then discarded), then realized the data is single-consumer and co-location is better. This plan replaces that revert plan.

## Why this design

`PERMISSION_DEFINITIONS` and `ROLE_PERMISSION_KEYS` each have exactly one runtime consumer — `prisma/seed.ts`. Verified by grep:
- `PERMISSION_DEFINITIONS` consumers (live source only): `prisma/seed.ts:4,48`.
- `ROLE_PERMISSION_KEYS` consumers (live source only): `prisma/seed.ts:4,141,150`.
- `PermissionDefinition` consumers: `constants/permissions.ts:17,27,28` (defines `PermissionString`, `permission()`); `constants/permissions.ts:186` (declares it).

Since the runtime constants (`PERMISSIONS`, `permission()`) need `PermissionDefinition` for typing, the *type* must remain reachable from `constants/`. Options considered:
1. **Type-only import from `prisma/seed.ts`** — chosen. No runtime coupling (type-only imports are erased).
2. Hand-define `PermissionDefinition` in both files — drift risk if a permission is added.
3. Move only `PERMISSION_DEFINITIONS` and `ROLE_PERMISSION_KEYS`, keep `PermissionDefinition` in `constants/` — would require defining a "phantom" `PERMISSION_DEFINITIONS` literal in `constants/` for type derivation, defeating the purpose.

Option 1 wins: types live with their data; runtime code reaches them via a one-line type-only import.

## Global Constraints

- **No behavior change.** The seed function iterates the same array; runtime permission checks resolve to the same values.
- **No schema or DB changes.** `auth_permission.key` rows stay byte-identical.
- **Atomic, focused commits** — one logical change per commit.
- **Type-only import** for the cross-file type reference (`import type { PermissionDefinition }`). No runtime import of seed data from `constants/permissions.ts`.

---

## File Structure

### Modified
- `prisma/seed.ts` — drop the import of `PERMISSION_DEFINITIONS` / `ROLE_PERMISSION_KEYS`; add the 3 declarations (`PERMISSION_DEFINITIONS` array, `PermissionDefinition` type, `ROLE_PERMISSION_KEYS` const) verbatim from `constants/permissions.ts:117,186,192`. Place near the top of the file (above the seed function).
- `constants/permissions.ts` — remove the 3 declarations; add `import type { PermissionDefinition } from '@/prisma/seed';` (relative alias path).

### Not modified
- All other source files — none import `PERMISSION_DEFINITIONS` or `ROLE_PERMISSION_KEYS`; none import `PermissionDefinition`.
- `docs/**` — historical planning/handoff/spec docs reference the old path; out of scope.
- The runtime behavior of `prisma/seed.ts` (the seed logic that uses these constants) — unchanged.

---

## Affected Callers — Full Inventory

Live source-code references to the 3 exports (after this plan):

| File | Symbol | After plan |
| --- | --- | --- |
| `prisma/seed.ts` | `PERMISSION_DEFINITIONS`, `ROLE_PERMISSION_KEYS` | declared locally; no import needed |
| `constants/permissions.ts` | `PermissionDefinition` | `import type` from `@/prisma/seed` |

`PermissionDefinition` is the only symbol that crosses file boundaries. Its declaration moves from `constants/permissions.ts` to `prisma/seed.ts`; `constants/permissions.ts` references it via a type-only import.

`PERMISSION_DEFINITIONS` and `ROLE_PERMISSION_KEYS` move but no other file references them — they are purely local to `prisma/seed.ts` after the move.

---

### Task 1: Add the 3 declarations to `prisma/seed.ts`

**Files:**
- Modify: `prisma/seed.ts`

**Interfaces:**
- Produces (local to file): `PERMISSION_DEFINITIONS` (52 entries), `PermissionDefinition` (type derived from `PERMISSION_DEFINITIONS[number]`), `ROLE_PERMISSION_KEYS` (5 roles)

- [ ] **Step 1: Read the current source for the 3 declarations**

The source of truth is `constants/permissions.ts:117-211`:
- Lines 117-184: `PERMISSION_DEFINITIONS` array (52 entries, with comments)
- Line 186: `export type PermissionDefinition = (typeof PERMISSION_DEFINITIONS)[number];`
- Line 192-211: `ROLE_PERMISSION_KEYS` const (5 roles)

Read those three blocks verbatim. They will be inserted into `prisma/seed.ts` in the same form, including the doc comments.

- [ ] **Step 2: Drop the now-redundant import on `prisma/seed.ts:4`**

Current line 4:
```ts
import { PERMISSION_DEFINITIONS, ROLE_PERMISSION_KEYS } from '../constants/permissions';
```

Delete this line. The 3 declarations become local to the file; no import is needed.

- [ ] **Step 3: Insert the 3 declarations above the seed function**

Find the top of `prisma/seed.ts` (the existing `import` lines + the file's main `async function main()` or seed loop). Insert the 3 declarations **after the last `import` statement and before the first executable code** (typically before the `async function main()` or seed-loop opening).

Insert this block:

```ts
/**
 * Raw permission definitions — used to populate the `auth_permission` table.
 * Adding a new permission = add an entry here AND add a matching entry to
 * `PERMISSIONS` in `constants/permissions.ts`.
 */
const PERMISSION_DEFINITIONS = [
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

type PermissionDefinition = (typeof PERMISSION_DEFINITIONS)[number];

/**
 * Role → permission keys mapping for seed.
 * admin.access and staff.access are explicitly listed (not derived from role name).
 */
const ROLE_PERMISSION_KEYS = {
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

Note: these are now `const` (not `export const`) because the file is the only consumer. If the rest of `prisma/seed.ts` does not need to export them, they stay local. The brief above uses `const` deliberately — no `export` keyword.

- [ ] **Step 4: Verify the local declarations are in place**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -nE "^(const|type) (PERMISSION_DEFINITIONS|PermissionDefinition|ROLE_PERMISSION_KEYS)" prisma/seed.ts
```

Expected: 3 lines (in any order) — one per declaration.

- [ ] **Step 5: Verify the original import is gone**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -n "from '\.\./constants/permissions'" prisma/seed.ts
```

Expected: no output.

- [ ] **Step 6: Typecheck**

The local declarations plus the now-removed import should resolve. `prisma/seed.ts` is a self-contained seed module — no type cross-dependency.

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | grep "prisma/seed"
```

Expected: no output. (Note: `constants/permissions.ts` will error briefly because it still imports `PermissionDefinition` from `@/lib/auth/permissions-seed` which is deleted. Task 2 fixes that.)

- [ ] **Step 7: Commit**

```bash
git add prisma/seed.ts
git commit -m "refactor(prisma): inline PERMISSION_DEFINITIONS + ROLE_PERMISSION_KEYS into seed.ts"
```

---

### Task 2: Strip the 3 declarations from `constants/permissions.ts` + add type-only import

**Files:**
- Modify: `constants/permissions.ts`

**Interfaces:**
- Removes: `PERMISSION_DEFINITIONS` (data), `PermissionDefinition` (type), `ROLE_PERMISSION_KEYS` (data)
- Adds: `import type { PermissionDefinition } from '@/prisma/seed';` at the top

- [ ] **Step 1: Read the current `constants/permissions.ts`**

Confirm the 3 declarations are at lines 117, 186, 192 (per the post-`111e57d` state) and identify the boundary between the runtime constants section and the seed-data section. The seed-data section starts around line 100-117 (after the top-of-file doc comment ends and a blank line).

- [ ] **Step 2: Delete the 3 seed-data declarations**

Use `Edit` with `old_string` matching the entire seed-data block, including:
- The blank line / transition comment
- The `/** Raw permission definitions … */` doc comment
- The `export const PERMISSION_DEFINITIONS = [...]` array (lines 117-184)
- The `export type PermissionDefinition = ...` line (line 186)
- The `/** Role → permission keys … */` doc comment
- The `export const ROLE_PERMISSION_KEYS = {...}` const (lines 192-211)

Replace with an empty string. The file should end after `export type PermissionConstant = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];` (line ~104 of the post-strip file).

**Important:** Also remove the `export` keyword from these declarations when in `prisma/seed.ts`. Since `constants/permissions.ts` had `export const` (because they were public API), and `prisma/seed.ts` now has them as `const` (no export), the move includes the visibility change. Confirm in Task 1 that the new declarations in `prisma/seed.ts` use `const` not `export const`.

- [ ] **Step 3: Update the top-of-file doc comment**

The current doc block (lines 1-19 of `constants/permissions.ts`, after the prior plan's `111e57d`) talks about "single home for everything permission-related" with a "Seed data" subsection listing `PERMISSION_DEFINITIONS`, `PermissionDefinition`, and `ROLE_PERMISSION_KEYS`. After this plan those moves out, so the doc must be updated.

Replace the existing top-of-file doc block with:

```ts
/**
 * Runtime permission constants — used by services, server actions, and layouts.
 *
 * - `PERMISSIONS` — typed constant object covering all known permission keys.
 * - `PermissionString` — the string type for permission keys, e.g. "users.delete".
 * - `permission()` — helper for constructing one-off permission strings at runtime.
 * - `PermissionConstant` — union of every value in `PERMISSIONS`.
 * - `PermissionDefinition` — type imported from `prisma/seed.ts` (where the
 *   seed data `PERMISSION_DEFINITIONS` lives). Used here to derive
 *   `PermissionString` and to constrain `permission()`.
 *
 * To add a new permission: edit `prisma/seed.ts` (add to `PERMISSION_DEFINITIONS`
 * + any role grants in `ROLE_PERMISSION_KEYS`) AND add a typed constant here.
 */
```

This replaces the older "single home for everything" framing with the accurate "runtime constants" framing, while still documenting the cross-file dependency (`PermissionDefinition` lives in `prisma/seed.ts`).

- [ ] **Step 4: Add the type-only import**

Insert at the top of the file (after the doc comment, before `export type PermissionString`):

```ts
import type { PermissionDefinition } from '@/prisma/seed';
```

- [ ] **Step 5: Verify file shape**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -nE "^export (const|type|function)" constants/permissions.ts
```

Expected: 4 lines (runtime constants only):
1. `export type PermissionString`
2. `export function permission`
3. `export const PERMISSIONS`
4. `export type PermissionConstant`

(Note: `PermissionDefinition` is now imported, not declared — won't appear in the `export` regex.)

Also verify the type-only import is in place:
```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && head -15 constants/permissions.ts | grep "import type"
```

Expected: a line matching `import type { PermissionDefinition } from '@/prisma/seed';`.

- [ ] **Step 6: Typecheck — full project**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | head -10
```

Expected: zero errors. The `PermissionDefinition` type is imported as type-only from `@/prisma/seed`; `permission()` and `PERMISSIONS` continue to derive their types from it.

- [ ] **Step 7: ESLint**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx eslint constants/permissions.ts prisma/seed.ts
```

Expected: zero errors on the touched files.

- [ ] **Step 8: Commit**

```bash
git add constants/permissions.ts
git commit -m "refactor(constants): strip PERMISSION_DEFINITIONS + ROLE_PERMISSION_KEYS (moved to prisma/seed.ts)"
```

---

### Task 3: Final verification

- [ ] **Step 1: Full typecheck**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 2: Confirm no remaining cross-file references**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rn "from ['\"]@/constants/permissions['\"]" \
  services/ app/ actions/ data/ lib/ hooks/ components/ constants/ prisma/ 2>/dev/null
```

Expected: no matches. (Only `constants/permissions.ts` itself is the consumer of its own exports; `prisma/seed.ts` no longer imports anything from `constants/permissions` after Task 1.)

- [ ] **Step 3: Confirm only `prisma/seed.ts` owns the seed data**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rE "PERMISSION_DEFINITIONS|ROLE_PERMISSION_KEYS" \
  services/ app/ actions/ data/ lib/ hooks/ components/ constants/ prisma/ 2>/dev/null | grep -v "^prisma/seed.ts:"
```

Expected: no output. The only file referencing these two constants is now `prisma/seed.ts`.

- [ ] **Step 4: Confirm 52 entries**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -cE "^\s+\{ resource:" prisma/seed.ts
```

Expected: `52` (matches the source-of-truth count).

- [ ] **Step 5: ESLint on touched files**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx eslint constants/permissions.ts prisma/seed.ts
```

Expected: zero errors.

- [ ] **Step 6: Build (if time permits)**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npm run build 2>&1 | tail -20
```

Expected: build succeeds. If it fails for reasons unrelated to this refactor (e.g., pre-existing build issues), note them but do not fix.

- [ ] **Step 7: Prisma seed smoke (if infra available)**

If a live MariaDB/MySQL is available:

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx prisma db seed 2>&1 | tail -20
```

Expected: seed runs and creates the same `auth_permission` and `auth_role_permission` rows it did before. If infra is unavailable, mark SKIPPED with reason.

---

## Self-Review (against this plan)

**1. Spec coverage:**
- Move `PERMISSION_DEFINITIONS` + `ROLE_PERMISSION_KEYS` (and `PermissionDefinition` type) into `prisma/seed.ts` — Task 1.
- Remove the 3 declarations from `constants/permissions.ts` + add the type-only import — Task 2.
- Verify with typecheck + grep + 52-entry count + ESLint + (optional) build/seed — Task 3.

**2. Placeholder scan:** No "TBD" markers. Every step lists exact lines and exact replacements.

**3. Type consistency:**
- `PERMISSION_DEFINITIONS`, `PermissionDefinition`, `ROLE_PERMISSION_KEYS` are reproduced byte-for-byte from `constants/permissions.ts`.
- `PermissionDefinition` is imported as type-only from `@/prisma/seed`; no runtime coupling.
- `permission()` and `PERMISSIONS` (in `constants/permissions.ts`) still derive from `PermissionDefinition` — type resolution is unchanged because the import is type-only and resolves the same way.
- Visibility changed: declarations are no longer `export`-marked in `prisma/seed.ts` because the file is the only consumer. No external API surface change for runtime callers.

---

## Risks & Mitigations

| Risk | Mitigation |
| --- | --- |
| Byte drift in the copy | Task 1 Step 1 reads source from `constants/permissions.ts:117-211`. Task 3 Step 4 verifies 52-entry count. |
| Runtime import of seed data | Mitigation: `PermissionDefinition` is imported as type-only (`import type`). TypeScript erases the import at compile time; no runtime dependency from app code on seed file. |
| `prisma/seed.ts` style mismatch with rest of project | Mitigation: read the file first to match existing indentation and comment style. |
| Other code depends on `PermissionDefinition` as a runtime value | None does — verified by grep across `services/`, `app/`, `actions/`, `data/`, `lib/`, `hooks/`, `components/`, `prisma/`. Only `constants/permissions.ts` references it, and only as a type. |
| Adding a new permission requires editing two files | Documented in the top-of-file JSDoc in `constants/permissions.ts` (Task 2 Step 3). Existing convention already requires this — no behavior change. |
| Historical doc references to `lib/auth/permissions-seed.ts` (deleted in prior plan) | Out of scope per CLAUDE.md "Source of Truth" rules (docs are snapshots, not auto-updated). No action. |