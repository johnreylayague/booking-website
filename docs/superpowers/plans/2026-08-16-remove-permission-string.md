# Remove `PermissionString` Type

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Drop the `PermissionString` type entirely. Replace every `PermissionString` reference (parameter, return type, generic argument, `as` cast) with `string`. Accept drift — runtime permission checks lose the 52-key union type contract and rely on string equality.

**Architecture:**

```
constants/permissions.ts                     Other 7 caller files
  - export type PermissionString = ...    →   - import type { PermissionString }  → removed
  - 'users.view' as PermissionString       →   - perm: PermissionString            → perm: string
  - PermissionConstant                    →   - Set<PermissionString>             → Set<string>
  - PERMISSIONS                           →   - Promise<PermissionString[]>       → Promise<string[]>
                                            - key as PermissionString            → key as string
```

After this plan: every permission-related value is typed as `string`. Runtime checks still work (string equality is unchanged), but TypeScript no longer flags typos in `requirePermission(...)` calls. Drift accepted by user: when a new permission is added, no typed list goes stale — there's no typed list at all.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Prisma.

**Spec:** This plan — driven by user feedback: "i meant to remove this itself PermissionString, we dont add type for this". The previous plan (`2026-08-16-remove-permission-definition.md`) hand-wrote the 52-key union; the user wants no type at all.

## Why this design

`PermissionString` is currently a 52-key string literal union derived (formerly) from `PermissionDefinition['key']`. Removing it entirely means:
- `PERMISSIONS.*` value types: each value becomes `string` (the `as PermissionString` casts disappear; TS infers `string` from the literal).
- Parameter / return types in 7 caller files: `PermissionString` → `string`.
- Sets, promises, generic args: same.

**Trade-off accepted:** Lose compile-time typo protection on permission keys. Example — `requirePermission('users.vie')` would now pass typecheck and only fail at runtime. The user explicitly accepts this.

## Global Constraints

- **No behavior change.** Runtime permission checks resolve to the same string values.
- **No schema or DB changes.** `auth_permission.key` rows stay byte-identical.
- **Atomic, focused commits** — one logical change per file. Tasks 1-8 each touch one file.
- **No new types introduced.** Replacements use `string`, not other types.

---

## File Structure

### Modified (8 files)
- `constants/permissions.ts` — drop the `export type PermissionString = ...` block; drop all 50 `as PermissionString` casts on `PERMISSIONS.*` values; drop the doc-comment `PermissionString` bullet.
- `constants/auth-permissions.ts` — drop the `import type { PermissionString }` line; drop 4 `as PermissionString` casts on `AUTH_PERMISSIONS.*` values.
- `actions/auth-actions.ts` — drop the `import type { PermissionString }` line; change `perm: PermissionString` to `perm: string`.
- `services/permission-service.ts` — drop the `import type { PermissionString }` line; change 2 `PermissionString` parameter types to `string`.
- `services/page-service.ts` — drop the `import type { PermissionString }` line; drop 2 `as PermissionString` casts.
- `data/dto-helpers.ts` — drop the `import type { PermissionString }` line; change 5 function signatures (`hasPermission`, `hasAnyPermission`, `hasAllPermissions`, etc.) to use `string`; drop 1 `as PermissionString` cast.
- `data/permissions-dto.ts` — drop the `import type { PermissionString }` line; change 1 return type to `Promise<string[]>`; change `Set<PermissionString>` to `Set<string>`; drop 2 `as PermissionString` casts.
- `lib/auth/rbac-policy.ts` — drop the `import { ..., type PermissionString }` line; change `Set<PermissionString>` (3 occurrences) to `Set<string>`; drop 1 `as PermissionString` cast.

### Not modified
- `prisma/seed.ts` — does not reference `PermissionString`.
- `docs/**` — historical; out of scope.

---

## Affected Callers — Full Inventory

`PermissionString` references in live source (before this plan):

| File | Line | Usage |
| --- | --- | --- |
| `constants/permissions.ts` | 14 (doc) | doc comment mentioning `PermissionString` |
| `constants/permissions.ts` | 16 (doc) | doc comment |
| `constants/permissions.ts` | 20 | `export type PermissionString = ...` |
| `constants/permissions.ts` | 22 (doc) | doc comment for `PermissionString` type alias |
| `constants/permissions.ts` | (50 lines) | `as PermissionString` casts on `PERMISSIONS.*` values |
| `constants/auth-permissions.ts` | 1 | `import type { PermissionString }` |
| `constants/auth-permissions.ts` | 8-11 | 4 `as PermissionString` casts on `AUTH_PERMISSIONS.*` values |
| `actions/auth-actions.ts` | 24 | `import type { PermissionString }` |
| `actions/auth-actions.ts` | 236 | `perm: PermissionString` parameter type |
| `services/permission-service.ts` | 6 | `import type { PermissionString }` |
| `services/permission-service.ts` | 15 | `key: PermissionString` parameter type |
| `services/permission-service.ts` | 33 | `perm: PermissionString` parameter type |
| `services/page-service.ts` | 20 | `import type { PermissionString }` |
| `services/page-service.ts` | 90 | `as PermissionString` cast |
| `services/page-service.ts` | 127 | `as PermissionString` cast |
| `data/dto-helpers.ts` | 9 | `import type { PermissionString }` |
| `data/dto-helpers.ts` | 80-81 | `userPerms: PermissionString[]`, `needed: PermissionString` |
| `data/dto-helpers.ts` | 90 | `as PermissionString` cast |
| `data/dto-helpers.ts` | 108-109 | `userPerms: PermissionString[]`, `needed: PermissionString` |
| `data/dto-helpers.ts` | 122-123 | `userPerms: PermissionString[]`, `needed: PermissionString[]` |
| `data/dto-helpers.ts` | 136-137 | `userPerms: PermissionString[]`, `needed: PermissionString[]` |
| `data/permissions-dto.ts` | 3 | `import type { PermissionString }` |
| `data/permissions-dto.ts` | 17 | `Promise<PermissionString[]>` return type |
| `data/permissions-dto.ts` | 60 | `Set<PermissionString>` |
| `data/permissions-dto.ts` | 66, 74 | `as PermissionString` casts |
| `lib/auth/rbac-policy.ts` | 3 | `import { PERMISSIONS, type PermissionString }` |
| `lib/auth/rbac-policy.ts` | 99, 132, 158 | `Set<PermissionString>` |
| `lib/auth/rbac-policy.ts` | 159 | `as PermissionString` cast |

After this plan: zero `PermissionString` references in source.

---

### Task 1: Drop `PermissionString` from `constants/permissions.ts`

**Files:**
- Modify: `constants/permissions.ts`

- [ ] **Step 1: Read the current file**

Confirm the structure: top-of-file doc + `import type { PermissionDefinition }` line + `export type PermissionString` block + `PERMISSIONS` const + `PermissionConstant` type. The `import type` line for `PermissionDefinition` was kept in the prior plan; verify.

- [ ] **Step 2: Drop the cross-file type import**

Delete the `import type { PermissionDefinition } from '@/prisma/seed';` line entirely. No longer needed (nothing in this file references `PermissionDefinition`).

- [ ] **Step 3: Drop the `PermissionString` type alias block**

Delete the entire block (lines 14-23 area, including the JSDoc + the type alias). Look for the `/**` JSDoc immediately before `export type PermissionString` and delete through the closing `;`.

- [ ] **Step 4: Update the top-of-file doc**

Replace the existing top-of-file doc block (mentions `PermissionString` and the "extend the `PermissionString` literal union above" line) with a version that no longer references `PermissionString`:

```ts
/**
 * Runtime permission constants — used by services, server actions, and layouts.
 *
 * - `PERMISSIONS` — typed constant object covering all known permission keys.
 * - `PermissionConstant` — union of every value in `PERMISSIONS`.
 *
 * To add a new permission: edit `prisma/seed.ts` (add to `PERMISSION_DEFINITIONS`
 * + any role grants in `ROLE_PERMISSION_KEYS`) and add a typed constant here.
 * (No typed key contract — runtime checks use plain `string`.)
 */
```

- [ ] **Step 5: Drop all 50 `as PermissionString` casts in the `PERMISSIONS` object**

For every `PERMISSIONS.*` value, remove the `as PermissionString` cast. The values stay string literals (`'users.view'`, etc.) — just no longer typed as `PermissionString`. TypeScript infers the literal type for each value; the `as const` on the object (line 108 area) keeps the object type narrow.

Replace pattern: `'X' as PermissionString,` → `'X',`

Use `Edit` with `replace_all: true` on a single occurrence of the pattern, then verify all 50 are gone.

- [ ] **Step 6: Verify file shape**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -nE "PermissionString|PermissionDefinition" constants/permissions.ts
```

Expected: no output.

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -nE "^export (const|type|function)" constants/permissions.ts
```

Expected: 2 lines:
1. `export const PERMISSIONS`
2. `export type PermissionConstant`

- [ ] **Step 7: Typecheck**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | head -10
```

Expected: zero errors. The 7 caller files still reference `PermissionString` and will fail typecheck at this point — that's expected. Tasks 2-8 fix them. **If errors mention only `constants/permissions.ts`, fix them; if errors mention the caller files, leave for Tasks 2-8.**

- [ ] **Step 8: ESLint**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx eslint constants/permissions.ts
```

Expected: zero errors.

- [ ] **Step 9: Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add constants/permissions.ts && git commit -m "refactor(constants): drop PermissionString type and 50 casts (use plain string)"
```

---

### Task 2: Drop `PermissionString` from `constants/auth-permissions.ts`

**Files:**
- Modify: `constants/auth-permissions.ts`

- [ ] **Step 1: Read the file**

Confirm: line 1 is `import type { PermissionString } from '@/constants/permissions';`. Lines 8-11 are the 4 `AUTH_PERMISSIONS.*` value casts (`ADMIN_ACCESS: 'admin.access' as PermissionString`, etc.).

- [ ] **Step 2: Drop the import line**

Delete line 1.

- [ ] **Step 3: Drop the 4 `as PermissionString` casts**

Replace each cast with nothing (keep the value, drop the `as PermissionString` suffix). Pattern: `'admin.access' as PermissionString,` → `'admin.access',` — apply to all 4 lines (8-11).

- [ ] **Step 4: Typecheck this file**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | grep "auth-permissions"
```

Expected: no output.

- [ ] **Step 5: ESLint**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx eslint constants/auth-permissions.ts
```

Expected: zero errors.

- [ ] **Step 6: Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add constants/auth-permissions.ts && git commit -m "refactor(constants): drop PermissionString from auth-permissions.ts"
```

---

### Task 3: Drop `PermissionString` from `actions/auth-actions.ts`

**Files:**
- Modify: `actions/auth-actions.ts`

- [ ] **Step 1: Read the file**

Confirm: line 24 `import type { PermissionString } from '@/constants/permissions';`. Line 236 has `export async function requireActionPermission(perm: PermissionString)`.

- [ ] **Step 2: Drop the import line**

Delete line 24.

- [ ] **Step 3: Change the parameter type**

Replace `perm: PermissionString` with `perm: string` in `requireActionPermission`'s signature.

- [ ] **Step 4: Typecheck + ESLint + Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | grep "auth-actions" && npx eslint actions/auth-actions.ts
```

Both should produce no output (after Task 1 + Task 2 + Task 3 fixes, `auth-actions.ts` is no longer broken).

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add actions/auth-actions.ts && git commit -m "refactor(actions): drop PermissionString from auth-actions.ts"
```

---

### Task 4: Drop `PermissionString` from `services/permission-service.ts`

**Files:**
- Modify: `services/permission-service.ts`

- [ ] **Step 1: Read the file**

Confirm: line 6 is the import. Lines 15 and 33 use `PermissionString` as parameter types.

- [ ] **Step 2: Drop the import line**

Delete line 6.

- [ ] **Step 3: Change 2 parameter types**

Line 15: `key: PermissionString` → `key: string`
Line 33: `perm: PermissionString` → `perm: string`

- [ ] **Step 4: Typecheck + ESLint + Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | grep "permission-service" && npx eslint services/permission-service.ts
```

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add services/permission-service.ts && git commit -m "refactor(services): drop PermissionString from permission-service.ts"
```

---

### Task 5: Drop `PermissionString` from `services/page-service.ts`

**Files:**
- Modify: `services/page-service.ts`

- [ ] **Step 1: Read the file**

Confirm: line 20 is the import. Lines 90 and 127 have `as PermissionString` casts.

- [ ] **Step 2: Drop the import line**

Delete line 20.

- [ ] **Step 3: Drop the 2 casts**

Line 90: `const key = page.requiredPermissionKey as PermissionString;` → `const key = page.requiredPermissionKey;` (or `as string` if the surrounding context requires an annotation — read first).
Line 127: `return hasPermission(perms, p.requiredPermissionKey as PermissionString);` → `return hasPermission(perms, p.requiredPermissionKey);` (same caveat).

- [ ] **Step 4: Typecheck + ESLint + Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | grep "page-service" && npx eslint services/page-service.ts
```

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add services/page-service.ts && git commit -m "refactor(services): drop PermissionString from page-service.ts"
```

---

### Task 6: Drop `PermissionString` from `data/dto-helpers.ts`

**Files:**
- Modify: `data/dto-helpers.ts`

- [ ] **Step 1: Read the file**

Confirm: line 9 is the import. Lines 80-81, 90, 108-109, 122-123, 136-137 use `PermissionString` in signatures + one cast at line 90.

- [ ] **Step 2: Drop the import line**

Delete line 9.

- [ ] **Step 3: Replace 5 function signatures + 1 cast**

The signatures follow this pattern (5 occurrences):
```ts
  userPerms: PermissionString[],
  needed: PermissionString
```
or
```ts
  userPerms: PermissionString[],
  needed: PermissionString[]
```

Replace `PermissionString` with `string` everywhere. Use `Edit` with `replace_all: true` on the simple pattern `PermissionString` → `string`.

For line 90's `as PermissionString` cast: replace with nothing or `as string` per context.

- [ ] **Step 4: Typecheck + ESLint + Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | grep "dto-helpers" && npx eslint data/dto-helpers.ts
```

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add data/dto-helpers.ts && git commit -m "refactor(data): drop PermissionString from dto-helpers.ts"
```

---

### Task 7: Drop `PermissionString` from `data/permissions-dto.ts`

**Files:**
- Modify: `data/permissions-dto.ts`

- [ ] **Step 1: Read the file**

Confirm: line 3 is the import. Lines 17, 60, 66, 74 use `PermissionString`.

- [ ] **Step 2: Drop the import line**

Delete line 3.

- [ ] **Step 3: Replace references**

Line 17: `Promise<PermissionString[]>` → `Promise<string[]>`
Line 60: `new Set<PermissionString>()` → `new Set<string>()`
Lines 66, 74: `as PermissionString` casts → drop (or `as string` if context requires).

- [ ] **Step 4: Typecheck + ESLint + Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | grep "permissions-dto" && npx eslint data/permissions-dto.ts
```

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add data/permissions-dto.ts && git commit -m "refactor(data): drop PermissionString from permissions-dto.ts"
```

---

### Task 8: Drop `PermissionString` from `lib/auth/rbac-policy.ts`

**Files:**
- Modify: `lib/auth/rbac-policy.ts`

- [ ] **Step 1: Read the file**

Confirm: line 3 is `import { PERMISSIONS, type PermissionString } from '@/constants/permissions';`. Lines 99, 132, 158 use `Set<PermissionString>`. Line 159 has an `as PermissionString` cast.

- [ ] **Step 2: Drop the type-only portion of the import**

The current import mixes a value (`PERMISSIONS`) and a type (`PermissionString`). Replace line 3 with:

```ts
import { PERMISSIONS } from '@/constants/permissions';
```

This keeps the value import and drops the type import. (If the file had `import type` syntax, it would be a clean drop; mixed imports need this surgical edit.)

- [ ] **Step 3: Replace 3 `Set<PermissionString>` + 1 cast**

Replace `Set<PermissionString>` with `Set<string>` everywhere. Replace the line-159 cast with nothing or `as string`.

- [ ] **Step 4: Typecheck + ESLint + Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | grep "rbac-policy" && npx eslint lib/auth/rbac-policy.ts
```

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add lib/auth/rbac-policy.ts && git commit -m "refactor(lib/auth): drop PermissionString from rbac-policy.ts"
```

---

### Task 9: Final verification

- [ ] **Step 1: Full typecheck**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 2: Confirm `PermissionString` is gone everywhere**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rn "PermissionString" services/ app/ actions/ data/ lib/ constants/ prisma/ 2>/dev/null
```

Expected: no output.

- [ ] **Step 3: Confirm `PermissionDefinition` is also gone** (sanity check)

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rn "PermissionDefinition" services/ app/ actions/ data/ lib/ constants/ prisma/ 2>/dev/null
```

Expected: no output.

- [ ] **Step 4: ESLint on all 8 touched files**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx eslint constants/permissions.ts constants/auth-permissions.ts actions/auth-actions.ts services/permission-service.ts services/page-service.ts data/dto-helpers.ts data/permissions-dto.ts lib/auth/rbac-policy.ts
```

Expected: zero errors (pre-existing warnings unrelated to this refactor are acceptable).

- [ ] **Step 5: Build (if time permits)**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npm run build 2>&1 | tail -20
```

Expected: build succeeds.

---

## Hard rules

- Tasks 1-8 run in order; each commits independently. After Task 1, intermediate commits leave the typecheck broken (other files still reference `PermissionString`); Tasks 2-8 fix them one file at a time. **This is acceptable** — intermediate typecheck failures are normal during a multi-file type removal and don't block later tasks.
- Each task is one atomic commit on one file.
- No new types introduced. `PermissionString` → `string`.
- Do not modify `prisma/seed.ts` (already clean from prior plans).

---

## Self-Review (against this plan)

**1. Spec coverage:**
- Drop `PermissionString` from `constants/permissions.ts` (type alias + 50 casts + import line) — Task 1.
- Drop from `constants/auth-permissions.ts` — Task 2.
- Drop from `actions/auth-actions.ts` — Task 3.
- Drop from `services/permission-service.ts` — Task 4.
- Drop from `services/page-service.ts` — Task 5.
- Drop from `data/dto-helpers.ts` — Task 6.
- Drop from `data/permissions-dto.ts` — Task 7.
- Drop from `lib/auth/rbac-policy.ts` — Task 8.
- Verify — Task 9.

**2. Placeholder scan:** No "TBD" markers. Every step lists exact lines and exact replacements.

**3. Type consistency:** all replacements use plain `string`; no new types introduced; every consumer updated.

---

## Risks & Mitigations

| Risk | Mitigation |
| --- | --- |
| Intermediate commits leave typecheck broken | Tasks 2-8 each fix one file; Task 9 confirms zero errors at the end. Intermediate states are acceptable. |
| Typo in `as` cast removal (e.g., leaving `as` without target) | `npx tsc --noEmit` in each task catches it. |
| 50 casts is a lot of edits | Task 1 uses `Edit` with `replace_all: true` on a uniform pattern. |
| Doc comment still mentions `PermissionString` | Tasks 1 and 2 update top-of-file docs; per-task doc updates not required. |
| Runtime typo protection lost | User explicitly accepts this trade-off. |