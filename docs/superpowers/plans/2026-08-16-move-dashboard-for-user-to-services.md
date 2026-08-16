# Move `dashboardForUser` to `services/dashboard-service.ts`

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the `dashboardForUser` function from `app/(protected)/layout.tsx` to a new dedicated service file `services/dashboard-service.ts`. The function uses async DB lookup + permission check, which is service-layer logic — it shouldn't live in a Next.js layout component.

**Architecture:**

```
app/(protected)/layout.tsx                  services/dashboard-service.ts (NEW)
  - imports dashboardForUser from ────▶   - dashboardForUser(userId): Promise<string | null>
    '@/services/dashboard-service'           (uses getUserPermissions, hasPermission,
                                              AUTH_PERMISSIONS, AUTH_DASHBOARDS)
  - local function definition deleted
  - all other layout logic unchanged
```

**Tech Stack:** Next.js 16 App Router, TypeScript strict.

**Spec:** This plan — driven by user request: "async function dashboardForUser(userId: string): Promise<string | null> { ... } this should be on the services folder".

## Why this move

`app/(protected)/layout.tsx` is a Next.js server component — its job is rendering layout + handling auth redirects. The `dashboardForUser` function does:
1. Async DB lookup (`getUserPermissions`)
2. Permission checks (`hasPermission`)
3. Pure-function logic returning a string

Steps 1-3 are service-layer concerns. The function is imported once (only caller: `app/(protected)/layout.tsx:81`) — moving it to `services/` separates logic from rendering.

## Global Constraints

- **No behavior change.** The function body is copied verbatim.
- **Atomic, focused commits** — one logical change per commit. 2 commits: new service file, layout update.
- **Match the existing `services/<topic>-service.ts` naming convention** (siblings: `auth-service.ts`, `booking-service.ts`, `page-service.ts`, etc.).

---

## File Structure

### Created
- `services/dashboard-service.ts` — new file, hosts `dashboardForUser` verbatim from `app/(protected)/layout.tsx:22-29`.

### Modified
- `app/(protected)/layout.tsx` — delete the local `dashboardForUser` function (lines 16-29 area, including its doc comment); add an import for the new location.

### Not modified
- `services/auth-service.ts` — already has a related `getAuthState` function; not touched.
- All other source files — none reference `dashboardForUser`.

---

## Affected Callers — Full Inventory

`dashboardForUser` references in live source (before this plan):

| File | Line | Usage |
| --- | --- | --- |
| `app/(protected)/layout.tsx` | 22 | local function definition |
| `app/(protected)/layout.tsx` | 81 | `await dashboardForUser(user.id)` (single caller, same file) |

After this plan:
- Definition moves to `services/dashboard-service.ts`.
- `app/(protected)/layout.tsx` imports from the new location.

No other files reference `dashboardForUser`.

---

### Task 1: Create `services/dashboard-service.ts`

**Files:**
- Create: `services/dashboard-service.ts`

- [ ] **Step 1: Read `app/(protected)/layout.tsx` lines 16-29**

Confirm the exact text of the doc comment + function definition to copy.

- [ ] **Step 2: Write the new file**

Create `services/dashboard-service.ts` containing:

```ts
import 'server-only';

import { getUserPermissions } from '@/data/permissions-dto';
import { hasPermission } from '@/lib/utils/permissions';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { AUTH_DASHBOARDS } from '@/constants/auth-dashboards';

/**
 * Pick the right dashboard for a signed-in user based on their permissions.
 * Priority (first match wins): admin > staff > cashier > customer.
 * Returns null when the user has none of the four access keys (defensive —
 * callers should send that case to /forbidden).
 */
export async function dashboardForUser(userId: string): Promise<string | null> {
  const perms = await getUserPermissions(userId);
  if (hasPermission(perms, AUTH_PERMISSIONS.ADMIN_ACCESS)) return AUTH_DASHBOARDS.ADMIN;
  if (hasPermission(perms, AUTH_PERMISSIONS.STAFF_ACCESS)) return AUTH_DASHBOARDS.STAFF;
  if (hasPermission(perms, AUTH_PERMISSIONS.CASHIER_ACCESS)) return AUTH_DASHBOARDS.CASHIER;
  if (hasPermission(perms, AUTH_PERMISSIONS.CUSTOMER_ACCESS)) return AUTH_DASHBOARDS.CUSTOMER;
  return null;
}
```

- [ ] **Step 3: Verify file shape**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -nE "^export" services/dashboard-service.ts
```

Expected: 1 line — `export async function dashboardForUser`.

- [ ] **Step 4: Typecheck (additive — no other file imports the new module yet)**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | head -5
```

Expected: zero errors. The new file is purely additive — `app/(protected)/layout.tsx` still has the local definition.

- [ ] **Step 5: ESLint**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx eslint services/dashboard-service.ts
```

Expected: zero errors.

- [ ] **Step 6: Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add services/dashboard-service.ts && git commit -m "feat(services): add dashboard-service.ts hosting dashboardForUser"
```

---

### Task 2: Update `app/(protected)/layout.tsx` to import from the new location

**Files:**
- Modify: `app/(protected)/layout.tsx`

- [ ] **Step 1: Read the current file**

Confirm lines 5-15 (imports + `dashboardForUser` doc + definition).

- [ ] **Step 2: Add the import line**

Add this import alongside the existing imports (near line 5):

```ts
import { dashboardForUser } from '@/services/dashboard-service';
```

Insert alphabetically / logically — keep the existing imports' order. Reasonable placement: after the `requirePageAccess` import (line 6) since both are service-layer imports.

- [ ] **Step 3: Delete the local definition**

Use `Edit` with `old_string` matching the contiguous block: the `/**` doc comment immediately above `dashboardForUser`, through the closing `}` of the function (lines 16-29 area). Delete entirely.

- [ ] **Step 4: Verify file shape**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -n "dashboardForUser" "app/(protected)/layout.tsx"
```

Expected: 2 lines — the new import + the call site (line 81 area). No function definition.

- [ ] **Step 5: Typecheck — full project**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | head -10
```

Expected: zero errors. `dashboardForUser` resolves from the new service file.

- [ ] **Step 6: ESLint**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx eslint "app/(protected)/layout.tsx"
```

Expected: zero errors.

- [ ] **Step 7: Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add "app/(protected)/layout.tsx" && git commit -m "refactor(app/protected): use dashboardForUser from services/dashboard-service"
```

---

### Task 3: Final verification

- [ ] **Step 1: Full typecheck**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 2: Confirm `dashboardForUser` lives in only one source file**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rln "dashboardForUser" services/ app/ lib/ data/ actions/ constants/ 2>/dev/null
```

Expected: 2 files:
- `services/dashboard-service.ts` (definition)
- `app/(protected)/layout.tsx` (import + call site)

No duplicates.

- [ ] **Step 3: ESLint on both touched files**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx eslint services/dashboard-service.ts "app/(protected)/layout.tsx"
```

Expected: zero errors (pre-existing warnings unrelated to this refactor are acceptable).

- [ ] **Step 4: Build (if time permits)**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npm run build 2>&1 | tail -20
```

Expected: build succeeds.

---

## Hard rules

- Tasks 1-2 run in order; intermediate commits leave typecheck clean (Task 1 additive, Task 2 deletes the local definition after the import is in place).
- No behavior change — function body is byte-for-byte.
- Do not touch `services/auth-service.ts` (already has a related `getAuthState` function; not part of this refactor).

---

## Self-Review (against this plan)

**1. Spec coverage:**
- Create `services/dashboard-service.ts` with `dashboardForUser` verbatim — Task 1.
- Update `app/(protected)/layout.tsx` to import from new location; delete local definition — Task 2.
- Verify — Task 3.

**2. Placeholder scan:** No "TBD" markers. Every step lists exact replacements.

**3. Type consistency:** Function signature preserved (`(userId: string): Promise<string | null>`). Import path string changes from local to `@/services/dashboard-service`. No new types introduced.

---

## Risks & Mitigations

| Risk | Mitigation |
| --- | --- |
| Missing `import 'server-only'` in new file | Task 1 Step 2 includes it explicitly. Service files in this repo use it (see `services/auth-service.ts:1`). |
| Accidentally editing other layout logic in Task 2 | Task 2 uses `Edit` to delete only the contiguous doc-comment + function block; no other line changes. |
| Function signature drift | Function body copied verbatim. Task 3 Step 5 typecheck catches any signature drift. |