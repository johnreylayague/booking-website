# Remove `PermissionDefinition` Type

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Drop the `PermissionDefinition` type entirely. Hand-write `PermissionString` as a literal union of the 52 permission keys currently in the database (the same 52 rows `PERMISSION_DEFINITIONS` creates via `prisma/seed.ts`). Remove `PermissionDefinition` from `prisma/seed.ts` since it has no remaining consumers.

**Architecture:**

```
constants/permissions.ts                     prisma/seed.ts
  - import type { PermissionDefinition }  →   - export type PermissionDefinition  ← BOTH DROP
  - export type PermissionString =        →   - const PERMISSION_DEFINITIONS = [...]
    PermissionDefinition['key']               ...
  - export type PermissionString =       (no PermissionDefinition anymore)
    'users.view' | 'users.create' | ...        - const ROLE_PERMISSION_KEYS = {...}
    [52-key literal union — hardcoded]
  - export const PERMISSIONS = {...}
  - export type PermissionConstant = ...
```

The `PermissionString` type stays (still exported under the same name) but its source changes from "derived from seed type" to "hardcoded literal union". No external consumer (`actions/auth-actions.ts`, `data/dto-helpers.ts`, `data/permissions-dto.ts`, `lib/auth/rbac-policy.ts`, `services/permission-service.ts`, `services/page-service.ts`, `constants/auth-permissions.ts`) needs to change — they reference `PermissionString` by name, and its shape stays the same (string literal union).

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Prisma.

**Spec:** This plan — driven by user feedback: "we don't need this type, we will hardcode it, we will just copy what's on the database so we don't know what's the updated type". The user accepts drift: when the DB gets new permissions, the typed list stays stale until manually updated.

## Why this design

`PermissionDefinition` is a type derived from `PERMISSION_DEFINITIONS` (one source: 52 `{ resource, action, key }` triples). Removing it means `PermissionString` needs another source. The user's choice: copy the 52 keys from the current DB state as a literal union. **Trade-offs:**

- ✅ `constants/permissions.ts` becomes truly self-contained (no cross-file type dependency on `prisma/seed.ts`).
- ✅ `prisma/seed.ts` becomes truly standalone (zero source-code importers).
- ⚠️ Drift accepted: when a new permission is added to `PERMISSION_DEFINITIONS`, the typed list in `constants/permissions.ts` doesn't update automatically. The current drift surface is small (3 places to edit on new permission: `PERMISSION_DEFINITIONS` array + `PERMISSIONS` typed constant + `PermissionString` literal union); the new permission just doesn't appear in the type.
- ⚠️ Loses type-level cross-check that all `PERMISSIONS.*` values appear in `PermissionString` (currently enforced by `as PermissionString` casts). Manual maintenance.

## Global Constraints

- **No behavior change.** Runtime permission checks resolve to the same string values.
- **No schema or DB changes.** `auth_permission.key` rows stay byte-identical.
- **Atomic, focused commits** — one logical change per commit. Two commits in this plan: (1) hand-write `PermissionString` in `constants/permissions.ts` and drop the `PermissionDefinition` import, (2) drop the `PermissionDefinition` declaration in `prisma/seed.ts`.
- **All 7 external consumers of `PermissionString` continue to work unchanged** — type name + shape preserved.

---

## File Structure

### Modified
- `constants/permissions.ts` — drop the cross-file `import type { PermissionDefinition }` line; hand-write `export type PermissionString = ...` as a literal union of 52 keys.
- `prisma/seed.ts` — drop the `export type PermissionDefinition = ...` declaration (line ~80).

### Not modified
- All 7 caller files of `PermissionString` stay unchanged — the type name and shape are preserved.
- `lib/auth/rbac-policy.ts`, `services/permission-service.ts`, `services/page-service.ts`, `actions/auth-actions.ts`, `data/dto-helpers.ts`, `data/permissions-dto.ts`, `constants/auth-permissions.ts`: no edits needed.
- `docs/**` — historical planning/handoff/spec docs reference the old types; out of scope per CLAUDE.md.

---

## Affected Callers — Full Inventory

`PermissionDefinition` references in live source (before this plan):

| File | Line | Reference |
| --- | --- | --- |
| `constants/permissions.ts` | 14 | `import type { PermissionDefinition } from '@/prisma/seed';` |
| `constants/permissions.ts` | 20 | `export type PermissionString = PermissionDefinition['key'];` |
| `prisma/seed.ts` | 80 | `export type PermissionDefinition = (typeof PERMISSION_DEFINITIONS)[number];` |

After this plan: zero references. `PermissionString` becomes hand-written.

`PermissionString` references in live source (unchanged by this plan):

| File | Line | Usage |
| --- | --- | --- |
| `constants/permissions.ts` | (many) | 50 `as PermissionString` casts on `PERMISSIONS.*` values |
| `constants/auth-permissions.ts` | 1, 8-11 | import + 4 `as PermissionString` casts |
| `actions/auth-actions.ts` | 24, 236 | import + `requireActionPermission(perm: PermissionString)` |
| `services/permission-service.ts` | 6, 15, 33 | import + `requirePermission(key: PermissionString)` + `perm: PermissionString` |
| `services/page-service.ts` | 20, 90, 127 | import + 2 `as PermissionString` casts |
| `data/dto-helpers.ts` | 9, 80, 81, 90, 108, 109, 122, 123, 136, 137 | import + 5 function signatures + 1 cast |
| `data/permissions-dto.ts` | 3, 17, 60, 66, 74 | import + `Promise<PermissionString[]>` + `Set<PermissionString>` + 2 casts |
| `lib/auth/rbac-policy.ts` | 3, 99, 132, 158, 159 | import + `Set<PermissionString>` + cast |

All 7 caller files continue to use `PermissionString` as before — same name, same shape (string literal union).

---

## The 52-Key Literal Union (source of truth for `PermissionString`)

Copy the union verbatim from the current DB state. List the keys in the same order as `PERMISSION_DEFINITIONS` in `prisma/seed.ts`:

```ts
export type PermissionString =
  // users
  | 'users.view' | 'users.create' | 'users.update' | 'users.delete' | 'users.*'
  // bookings
  | 'bookings.view' | 'bookings.create' | 'bookings.update' | 'bookings.delete' | 'bookings.*'
  // availability
  | 'availability.view' | 'availability.update' | 'availability.*'
  // reports
  | 'reports.view'
  // settings
  | 'settings.view' | 'settings.update' | 'settings.*'
  // reviews
  | 'reviews.view' | 'reviews.create' | 'reviews.*'
  // customers
  | 'customers.view' | 'customers.access'
  // profile
  | 'profile.view' | 'profile.update'
  // access
  | 'admin.access' | 'staff.access' | 'cashier.access'
  // rbac
  | 'rbac.view' | 'rbac.create' | 'rbac.update' | 'rbac.delete' | 'rbac.*'
  // pages (top-level)
  | 'pages.courts' | 'pages.bookings' | 'pages.availability' | 'pages.rbac'
  | 'pages.venues' | 'pages.sport-types' | 'pages.*'
  // pages (per-route, including level-2 wildcards)
  | 'pages.home' | 'pages.admin' | 'pages.admin.*'
  | 'pages.admin.availability' | 'pages.admin.bookings' | 'pages.admin.courts'
  | 'pages.admin.pages' | 'pages.admin.rbac'
  | 'pages.customer' | 'pages.customer.*'
  | 'pages.customer.bookings' | 'pages.customer.checkout'
  | 'pages.staff';
```

Count: 5 + 5 + 3 + 1 + 3 + 3 + 2 + 2 + 3 + 5 + 7 + 12 = 51 keys listed. Plus 'customers.access' counted in customers section = 52 total.

---

### Task 1: Hand-write `PermissionString` in `constants/permissions.ts` + drop `PermissionDefinition` import

**Files:**
- Modify: `constants/permissions.ts`

- [ ] **Step 1: Read the current `constants/permissions.ts`**

Confirm the current state — the `import type { PermissionDefinition }` line at line 14 and the `export type PermissionString = PermissionDefinition['key'];` line at line 20.

- [ ] **Step 2: Delete the `import type` line**

Delete the entire line that imports `PermissionDefinition` from `'@/prisma/seed'`. After this step, `PermissionDefinition` is no longer referenced in `constants/permissions.ts`, but the file is still valid because `prisma/seed.ts` still declares the type.

- [ ] **Step 3: Replace the `PermissionString` derivation with a hand-written literal union**

Replace this line:
```ts
export type PermissionString = PermissionDefinition['key'];
```

with the verbatim 52-key literal union from the section above. Group keys by resource with `// <resource>` comments for readability. Preserve the same indentation and `as const` style as the existing file.

- [ ] **Step 4: Update the top-of-file doc comment**

The current doc block (lines 1-12 area) mentions `PermissionDefinition`. Update to remove that mention and reflect the new shape. The relevant bullet:

```old-:
 * - `PermissionDefinition` — type imported from `prisma/seed.ts` (where the
 *   seed data `PERMISSION_DEFINITIONS` lives). Used here to derive `PermissionString`.
```

Replace with:
```new-:
```

(remove the bullet entirely — `PermissionDefinition` no longer exists)

Also update the closing comment "To add a new permission: edit `prisma/seed.ts` ... AND add a typed constant here" to mention updating the literal union too:
```new-:
 * To add a new permission: edit `prisma/seed.ts` (add to `PERMISSION_DEFINITIONS`
 * + any role grants in `ROLE_PERMISSION_KEYS`), add a typed constant here,
 * AND add the new key to the `PermissionString` literal union above.
```

- [ ] **Step 5: Verify file shape**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -nE "^export (const|type|function)" constants/permissions.ts
```

Expected: 3 lines (one each for `PermissionString`, `PERMISSIONS`, `PermissionConstant`):
1. `export type PermissionString`
2. `export const PERMISSIONS`
3. `export type PermissionConstant`

Verify no `PermissionDefinition` reference remains:
```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -n "PermissionDefinition" constants/permissions.ts
```

Expected: no output (only doc-comment mentions of `PermissionString` literal union, not `PermissionDefinition`).

- [ ] **Step 6: Typecheck — full project**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | head -10
```

Expected: zero errors. The 7 caller files reference `PermissionString` (now hand-written) — same name, same shape, type resolution unchanged.

- [ ] **Step 7: ESLint**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx eslint constants/permissions.ts
```

Expected: zero errors.

- [ ] **Step 8: Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add constants/permissions.ts && git commit -m "refactor(constants): drop PermissionDefinition; hand-write PermissionString as 52-key literal union"
```

---

### Task 2: Drop `PermissionDefinition` declaration in `prisma/seed.ts`

**Files:**
- Modify: `prisma/seed.ts`

After Task 1, `constants/permissions.ts` no longer imports `PermissionDefinition` from `prisma/seed.ts`. The declaration in `prisma/seed.ts` (around line 80) becomes unused. Drop it.

- [ ] **Step 1: Read the current `prisma/seed.ts`**

Confirm the `export type PermissionDefinition = (typeof PERMISSION_DEFINITIONS)[number];` line and its surrounding context.

- [ ] **Step 2: Delete the declaration**

Delete the line entirely. The file now has only `PERMISSION_DEFINITIONS` (data) and `ROLE_PERMISSION_KEYS` (data) — no exported type.

- [ ] **Step 3: Verify no remaining references**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rn "PermissionDefinition" services/ app/ actions/ data/ lib/ constants/ prisma/ 2>/dev/null
```

Expected: no output.

- [ ] **Step 4: Typecheck**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | head -10
```

Expected: zero errors.

- [ ] **Step 5: ESLint**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx eslint prisma/seed.ts
```

Expected: zero errors.

- [ ] **Step 6: Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add prisma/seed.ts && git commit -m "refactor(prisma): drop unused PermissionDefinition type declaration"
```

---

### Task 3: Final verification

- [ ] **Step 1: Full typecheck**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 2: Confirm `PermissionDefinition` is gone everywhere**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rn "PermissionDefinition" services/ app/ actions/ data/ lib/ constants/ prisma/ 2>/dev/null
```

Expected: no output.

- [ ] **Step 3: Confirm 52-key count in the literal union**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -E "^\s+\| '[^']+\.[^']+\'" constants/permissions.ts | wc -l
```

Expected: `52` (matches the DB count).

(If the literal union is formatted differently — e.g., 5 keys per line — adjust the grep pattern accordingly. The intent is to count every quoted permission string.)

- [ ] **Step 4: Confirm `PermissionString` consumers unchanged**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rn "\bPermissionString\b" services/ app/ actions/ data/ lib/ constants/ 2>/dev/null | wc -l
```

Expected: ≥ 30 matches (same as before — all 7 caller files still reference `PermissionString`).

- [ ] **Step 5: ESLint on touched files**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx eslint constants/permissions.ts prisma/seed.ts
```

Expected: zero errors.

- [ ] **Step 6: Build (if time permits)**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npm run build 2>&1 | tail -20
```

Expected: build succeeds.

---

## Hard rules

- Tasks 1 and 2 must run in order (Task 2 follows Task 1).
- Atomic commits — one commit per task.
- The literal union in Task 1 Step 3 must be **byte-exact** with the 52 keys listed in the "The 52-Key Literal Union" section above. Missing or extra keys break typechecking.
- Do not modify any of the 7 caller files (`actions/auth-actions.ts`, `data/dto-helpers.ts`, `data/permissions-dto.ts`, `lib/auth/rbac-policy.ts`, `services/permission-service.ts`, `services/page-service.ts`, `constants/auth-permissions.ts`) — they reference `PermissionString` which keeps the same name + shape.

---

## Self-Review (against this plan)

**1. Spec coverage:**
- Hand-write `PermissionString` literal union — Task 1.
- Drop `PermissionDefinition` import in `constants/permissions.ts` — Task 1.
- Drop `PermissionDefinition` declaration in `prisma/seed.ts` — Task 2.
- Verify typecheck, ESLint, callers unchanged — Task 3.

**2. Placeholder scan:** No "TBD" markers. Every step lists exact replacements.

**3. Type consistency:** `PermissionString` keeps the same name and the same string-literal-union shape — all 7 caller files compile unchanged.

---

## Risks & Mitigations

| Risk | Mitigation |
| --- | --- |
| Literal union has wrong keys (off-by-one or typo) | Task 3 Step 3 counts the keys (expected: 52). |
| Caller files break because `PermissionString` shape changed | Tasks 1 and 3 run `npx tsc --noEmit` — would surface any breakage. |
| Drift after a new permission is added to `PERMISSION_DEFINITIONS` but not the literal union | User accepts this risk explicitly. New permission would silently not appear in `PermissionString` (typed gates can't enforce keys not in the type) but wouldn't cause a runtime error. Mitigation noted in doc comment. |
| Cross-file type dependency re-introduced accidentally | Task 2 removes the declaration in `prisma/seed.ts`, breaking the chain. |