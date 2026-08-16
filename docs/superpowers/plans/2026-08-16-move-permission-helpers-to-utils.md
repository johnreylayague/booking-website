# Move Permission Helpers to `lib/utils/permissions.ts`

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the 4 permission-checking primitives (`hasPermission`, `hasExactPermission`, `hasAnyPermission`, `hasAllPermissions`) from `data/dto-helpers.ts` to a new dedicated file `lib/utils/permissions.ts`. Update all 6 source-code importers.

**Architecture:**

```
data/dto-helpers.ts                          lib/utils/permissions.ts (NEW)
  (still owns formatters/parsers)              - hasPermission (with wildcard walk)
                                              - hasExactPermission (no walk)
  - hasPermission          ──── moved ────▶    - hasAnyPermission
  - hasExactPermission     ──── moved ────▶    - hasAllPermissions
  - hasAnyPermission       ──── moved ────▶
  - hasAllPermissions      ──── moved ────▶
```

`lib/utils/` already exists with sibling files (`action-result.ts`, `date-format.ts`, `time-utils.ts`, `toast-utils.ts`, `utils.ts`) — the convention is `lib/utils/<topic>.ts`. The new file follows this pattern.

**Tech Stack:** Next.js 16 App Router, TypeScript strict.

**Spec:** This plan — driven by user request: "data\\dto-helpers.ts hasPermission function move this on utils folder with dedicated file if not existing yet". `lib/utils/` exists; just create the new dedicated file.

## Why this move

`data/dto-helpers.ts` mixes two unrelated concerns: (1) date/time formatters and parsers, and (2) permission-check primitives. The permission helpers don't depend on Prisma row types or DTO mappings — they're pure string-array logic. Co-locating them in `lib/utils/` puts them with other domain-agnostic utilities, where readers looking for `hasPermission(...)` would naturally search.

`hasExactPermission`, `hasAnyPermission`, and `hasAllPermissions` are currently unused in source code (only `hasPermission` has live callers), but they belong with the family and stay in the move for cohesion.

## Global Constraints

- **No behavior change.** Function signatures, implementations, JSDoc — all verbatim copies.
- **Atomic, focused commits** — 3 commits: new file, importer updates (batched), drop from old file.
- **Match the established `lib/utils/<topic>.ts` pattern.**

---

## File Structure

### Created
- `lib/utils/permissions.ts` — new file, hosts the 4 functions verbatim from `data/dto-helpers.ts`.

### Modified
- `services/auth-service.ts` — change import path on line 5.
- `services/page-service.ts` — change import path on line 5.
- `services/permission-service.ts` — change import path on line 4.
- `lib/auth/rbac-policy.ts` — change import path on line 2.
- `app/(protected)/layout.tsx` — change import path on line 8.
- `app/(public)/auth/layout.tsx` — change import path on line 5.
- `data/dto-helpers.ts` — drop the 4 functions + the "Permission check primitives" comment block. Keep formatters/parsers unchanged.

### Not modified
- `docs/**` — historical; not source.
- Other `lib/utils/*` files — unrelated.

---

## Affected Callers — Full Inventory

6 source-code files import `hasPermission` from `@/data/dto-helpers`:

| File | Line | Current import |
| --- | --- | --- |
| `services/auth-service.ts` | 5 | `import { hasPermission } from '@/data/dto-helpers';` |
| `services/page-service.ts` | 5 | `import { hasPermission } from '@/data/dto-helpers';` |
| `services/permission-service.ts` | 4 | `import { hasPermission } from '@/data/dto-helpers';` |
| `lib/auth/rbac-policy.ts` | 2 | `import { hasPermission } from '@/data/dto-helpers';` |
| `app/(protected)/layout.tsx` | 8 | `import { hasPermission } from '@/data/dto-helpers';` |
| `app/(public)/auth/layout.tsx` | 5 | `import { hasPermission } from '@/data/dto-helpers';` |

`hasExactPermission`, `hasAnyPermission`, `hasAllPermissions` have zero source-code importers (only doc references in `data/dto-helpers.ts` itself). They move with the family for cohesion; no other files need updating.

After the move, all 6 callers point at `@/lib/utils/permissions`. `data/dto-helpers.ts` no longer exports any permission function.

---

### Task 1: Create `lib/utils/permissions.ts`

**Files:**
- Create: `lib/utils/permissions.ts`

- [ ] **Step 1: Read the current `data/dto-helpers.ts`**

Confirm lines 54-138 (the "Permission check primitives" comment block + the 4 functions). Capture the verbatim text — implementations, JSDoc, and inline comments all transfer.

- [ ] **Step 2: Write the new file**

Create `lib/utils/permissions.ts` containing:

```ts
/**
 * Synchronous permission-check primitives — pure string-array logic, no DB.
 *
 * Domain-agnostic. Imported by `services/*` (auth-service, page-service,
 * permission-service), `lib/auth/rbac-policy.ts`, and `app/(protected)/layout.tsx`
 * / `app/(public)/auth/layout.tsx` for routing-time gates.
 *
 * Supports hierarchical wildcards at any depth: a grant for `pages.*` covers
 * everything below it. `pages.customer.*` covers `pages.customer` itself
 * (without this, a user with `pages.customer.*` would NOT pass the
 * `/customer` Account page gate, which is `pages.customer`).
 */

/**
 * Synchronous permission check — use when you already have the permission list.
 * Supports wildcards at any depth: "users.*" covers "users.view", and
 * "pages.admin.*" covers "pages.admin.<x>". A grant for `pages.*`
 * (the top-level wildcard) covers everything below it.
 *
 * `prefix.*` covers `prefix` itself (e.g. `pages.customer.*` covers
 * `pages.customer`) — without this, a user with `pages.customer.*`
 * would NOT see the `/customer` Account page (whose gate is
 * `pages.customer`).
 */
export function hasPermission(
  userPerms: string[],
  needed: string
): boolean {
  if (userPerms.includes(needed)) return true;

  // Walk every possible prefix and check for a `prefix.*` wildcard.
  // Stops at length because checking `needed.*` would only match a
  // hypothetical `needed.*` grant — but that's harmless to check too.
  const parts = needed.split('.');
  for (let i = 1; i <= parts.length; i++) {
    const wildcard = `${parts.slice(0, i).join('.')}.*` as string;
    if (userPerms.includes(wildcard)) return true;
  }

  return false;
}

/**
 * Exact permission check — no wildcard expansion.
 *
 * Use when the needed key is a single concrete grant. The page gate is the
 * case this exists for: `page.requiredPermissionKey` is always one explicit
 * key from `auth_permission.key`, so prefix-walking is dead work there.
 *
 * For wildcard-aware checks — where a `users.*` grant must satisfy a
 * `users.view` requirement — use `hasPermission` instead.
 */
export function hasExactPermission(
  userPerms: string[],
  needed: string
): boolean {
  return userPerms.includes(needed);
}

/**
 * Check if a user has ANY of the given permissions.
 * Returns true if at least one permission is satisfied.
 *
 * @example
 * hasAnyPermission(perms, [PERMISSIONS.USERS_VIEW, PERMISSIONS.USERS_UPDATE])
 */
export function hasAnyPermission(
  userPerms: string[],
  needed: string[]
): boolean {
  return needed.some((perm) => hasPermission(userPerms, perm));
}

/**
 * Check if a user has ALL of the given permissions.
 * Returns true if every permission is satisfied.
 *
 * @example
 * hasAllPermissions(perms, [PERMISSIONS.BOOKINGS_VIEW, PERMISSIONS.BOOKINGS_UPDATE])
 */
export function hasAllPermissions(
  userPerms: string[],
  needed: string[]
): boolean {
  return needed.every((perm) => hasPermission(userPerms, perm));
}
```

- [ ] **Step 3: Verify file shape**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -nE "^export function" lib/utils/permissions.ts
```

Expected: 4 lines (`hasPermission`, `hasExactPermission`, `hasAnyPermission`, `hasAllPermissions`).

- [ ] **Step 4: Typecheck (additive — should not affect other files)**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | head -5
```

Expected: zero errors. The new file is purely additive — `data/dto-helpers.ts` still has the same exports; nothing imports the new file yet.

- [ ] **Step 5: Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add lib/utils/permissions.ts && git commit -m "feat(lib/utils): add permissions.ts hosting permission-check primitives"
```

---

### Task 2: Update 6 importers to use the new path

**Files:**
- Modify: `services/auth-service.ts` (line 5)
- Modify: `services/page-service.ts` (line 5)
- Modify: `services/permission-service.ts` (line 4)
- Modify: `lib/auth/rbac-policy.ts` (line 2)
- Modify: `app/(protected)/layout.tsx` (line 8)
- Modify: `app/(public)/auth/layout.tsx` (line 5)

- [ ] **Step 1: For each of the 6 files, change the import path**

In all 6 files, replace:
```ts
import { hasPermission } from '@/data/dto-helpers';
```
with:
```ts
import { hasPermission } from '@/lib/utils/permissions';
```

Use `Edit` with `old_string` matching the exact current line in each file. Use `replace_all: true` only if the exact pattern appears once per file (verify by reading first).

- [ ] **Step 2: Verify all 6 imports updated**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rn "from '@/data/dto-helpers'" services/ lib/ app/ 2>/dev/null | grep "hasPermission"
```

Expected: no output (all `hasPermission` imports now point at the new path).

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rn "from '@/lib/utils/permissions'" services/ lib/ app/ 2>/dev/null
```

Expected: 6 lines (one per importer).

- [ ] **Step 3: Typecheck — full project**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | head -10
```

Expected: zero errors. Both files (`data/dto-helpers.ts` and `lib/utils/permissions.ts`) export `hasPermission` at this point, so typecheck passes regardless of which is imported — the rename is invisible until Task 3 drops the old definition.

- [ ] **Step 4: ESLint on the 6 touched files**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx eslint services/auth-service.ts services/page-service.ts services/permission-service.ts lib/auth/rbac-policy.ts "app/(protected)/layout.tsx" "app/(public)/auth/layout.tsx"
```

Expected: zero errors.

- [ ] **Step 5: Commit (single commit, 6 files)**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add services/auth-service.ts services/page-service.ts services/permission-service.ts lib/auth/rbac-policy.ts "app/(protected)/layout.tsx" "app/(public)/auth/layout.tsx" && git commit -m "refactor: repoint 6 hasPermission importers to lib/utils/permissions"
```

---

### Task 3: Drop the 4 functions from `data/dto-helpers.ts`

**Files:**
- Modify: `data/dto-helpers.ts`

After Tasks 1-2, the 4 functions live in `lib/utils/permissions.ts` and all 6 callers import from there. `data/dto-helpers.ts` no longer has any consumer of these functions — safe to delete.

- [ ] **Step 1: Read the current `data/dto-helpers.ts`**

Confirm the "Permission check primitives" comment block (lines 54-64 area, including the section header comment) and the 4 functions (lines 77-138 area). Capture the exact text to delete.

- [ ] **Step 2: Delete the 4 functions + their section comment**

Use `Edit` with `old_string` matching the contiguous block from the start of the "Permission check primitives" comment (line 54 area: `// ─────...───`) through the end of the `hasAllPermissions` function's closing `}`. Delete entirely.

The remaining file should contain only: top-of-file doc block + date/time formatters + string parsers.

- [ ] **Step 3: Update the top-of-file doc comment**

The current top-of-file doc (lines 1-7) reads:

```ts
/**
 * Reusable DTO helpers: formatters, mappers, pattern matchers, and the
 * permission-check primitives used by DTO gates.
 *
 * Domain-agnostic. Imported by `data/*-dto.ts` files. Companion to
 * `data/dto-types.ts` (the internal Prisma row types these functions take).
 */
```

Replace with:

```ts
/**
 * Reusable DTO helpers: formatters, mappers, and pattern matchers.
 *
 * Domain-agnostic. Imported by `data/*-dto.ts` files. Companion to
 * `data/dto-types.ts` (the internal Prisma row types these functions take).
 *
 * Permission-check primitives live in `lib/utils/permissions.ts`.
 */
```

(The phrase "and the permission-check primitives used by DTO gates" is dropped; the closing line is updated to point readers at the new location.)

- [ ] **Step 4: Verify file shape**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -nE "^export (function|const|type)" data/dto-helpers.ts
```

Expected: 5 lines (formatters + parsers only):
1. `export function formatDate`
2. `export function formatTimeOfDay`
3. `export function formatTime`
4. `export function parseLocalDate`
5. `export function parseTimeOfDay`

(No more `hasPermission`, `hasExactPermission`, `hasAnyPermission`, `hasAllPermissions`.)

- [ ] **Step 5: Typecheck — full project**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | head -10
```

Expected: zero errors. All 6 callers now reference `@/lib/utils/permissions`; `data/dto-helpers.ts` no longer exports the 4 functions.

- [ ] **Step 6: ESLint**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx eslint data/dto-helpers.ts
```

Expected: zero errors.

- [ ] **Step 7: Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add data/dto-helpers.ts && git commit -m "refactor(data): drop permission-check primitives (moved to lib/utils/permissions)"
```

---

### Task 4: Final verification

- [ ] **Step 1: Full typecheck**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 2: Confirm no `hasPermission` import remains from `dto-helpers`**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rn "hasPermission.*from '@/data/dto-helpers'" services/ lib/ app/ 2>/dev/null
```

Expected: no output.

- [ ] **Step 3: Confirm 4 permission helpers live in `lib/utils/permissions.ts` only**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rn "export function has\(Permission\|ExactPermission\|AnyPermission\|AllPermissions\)" services/ lib/ app/ data/ actions/ constants/ 2>/dev/null
```

Expected: 4 lines, all from `lib/utils/permissions.ts`.

- [ ] **Step 4: ESLint on all 8 touched files**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx eslint lib/utils/permissions.ts data/dto-helpers.ts services/auth-service.ts services/page-service.ts services/permission-service.ts lib/auth/rbac-policy.ts "app/(protected)/layout.tsx" "app/(public)/auth/layout.tsx"
```

Expected: zero errors (pre-existing warnings unrelated to this refactor are acceptable).

- [ ] **Step 5: Build (if time permits)**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npm run build 2>&1 | tail -20
```

Expected: build succeeds.

---

## Hard rules

- Tasks 1-3 run in order; intermediate commits leave typecheck clean (Task 1 additive, Task 2 importer-repoint while both files exist, Task 3 drops old).
- Task 2 is a single commit covering all 6 importers — matches the established batched-importer pattern from `2026-08-16-consolidate-permission-constants.md` Task 5.
- No new types introduced. Functions are byte-for-byte copies.

---

## Self-Review (against this plan)

**1. Spec coverage:**
- Create `lib/utils/permissions.ts` with the 4 functions verbatim — Task 1.
- Update 6 importers — Task 2.
- Drop the 4 functions from `data/dto-helpers.ts` + update top-of-file doc — Task 3.
- Verify — Task 4.

**2. Placeholder scan:** No "TBD" markers. Every step lists exact replacements.

**3. Type consistency:** Function signatures preserved (same names, same param types, same return types). Caller signatures in 6 files unchanged — only the import path string differs.

---

## Risks & Mitigations

| Risk | Mitigation |
| --- | --- |
| Import path string typo in any of 6 files | Task 2 Step 2 greps to confirm all 6 paths point at `@/lib/utils/permissions`. |
| Forgetting to delete the section-header comment in `data/dto-helpers.ts` | Task 3 Step 2 deletes the contiguous block including the section header. |
| Behavior change in any of the 4 functions | Functions are byte-for-byte copies. `npx tsc --noEmit` in Task 4 catches any signature drift. |
| Build failure (rare — type errors only) | Task 4 Step 5 runs `npm run build`. |