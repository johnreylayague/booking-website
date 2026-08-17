# RequirePermission Return-Result Refactor

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `requirePermission` in `services/permission-service.ts` to return a discriminated union (`RequirePermissionResult`) instead of throwing `UnauthorizedError`/`ForbiddenError`, matching the pattern used by server actions in `docs/notes/server-action-client-flow.md`.

**Architecture:** `requirePermission` becomes a pure query that returns `{ type, ...payload }`. Callers handle the result via type narrowing. The function no longer throws auth errors — it reports them as data.

**Tech Stack:** TypeScript, Next.js, Prisma, better-auth

**Spec:** This plan

---

## Context

**Current behavior** (`services/permission-service.ts:14-24`):
```ts
export async function requirePermission(key: string): Promise<SessionUserDTO> {
  const session = await getSessionUserDTO();
  if (!session) {
    throw new UnauthorizedError();   // throws across the server/action boundary
  }
  const perms = await getUserPermissions(session.id);
  if (!hasPermission(perms, key)) {
    throw new ForbiddenError(`Forbidden: missing permission "${key}"`);
  }
  return session;
}
```

**Problems with throwing:**
- Class info (`UnauthorizedError`, `ForbiddenError`) is lost when crossing the server/action boundary — client gets a plain `Error`
- Callers must use `try/catch` to handle auth denial, which conflates network errors with business-logic auth errors
- The `login` action in `actions/auth-actions.ts` already uses the return-result pattern with `ActionResult` discriminated unions

**Target behavior** (matches `login` action pattern):
```ts
export type RequirePermissionResult =
  | { type: typeof ActionResult.SUCCESS; user: SessionUserDTO }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string };

export async function requirePermission(key: string): Promise<RequirePermissionResult> {
  const session = await getSessionUserDTO();
  if (!session) {
    return { type: ActionResult.UNAUTHORIZED, message: 'Unauthorized' };
  }
  const perms = await getUserPermissions(session.id);
  if (!hasPermission(perms, key)) {
    return { type: ActionResult.FORBIDDEN, message: `Forbidden: missing permission "${key}"` };
  }
  return { type: ActionResult.SUCCESS, user: session };
}
```

---

## File Structure

### Files modified

| File | Change |
|---|---|
| `services/permission-service.ts` | Add `RequirePermissionResult` type; refactor `requirePermission` body; add `ActionResult` import |
| `services/booking-service.ts` | Update 10 call sites to handle result |
| `services/availability-service.ts` | Update 4 call sites |
| `services/review-service.ts` | Update 1 call site |
| `services/report-service.ts` | Update 1 call site |
| `services/cashier-pos-service.ts` | Update 1 call site |
| `services/page-service.ts` | Update 3 call sites |
| `lib/errors.ts` | `UnauthorizedError`/`ForbiddenError` remain (used elsewhere) — no changes |

### Files unchanged

- `docs/notes/server-action-client-flow.md` — reference doc, not modified
- `lib/utils/action-result.ts` — `ActionResult` constants already exist

---

## Call site inventory

Every caller uses `requirePermission` in one of two patterns:

**Pattern A — "gate only" (no return value used):**
```ts
await requirePermission(PERMISSIONS.BOOKINGS_VIEW);  // just enforces auth
// → add result handling with discard
```

**Pattern B — "gate + user" (return value used):**
```ts
const user = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
// → add result handling with user extraction
```

### Detailed call sites

| File | Line | Pattern | Action |
|---|---|---|---|
| `services/booking-service.ts` | 62 | B | Extract `user` from result |
| `services/booking-service.ts` | 68 | B | Extract `user` from result |
| `services/booking-service.ts` | 75 | A | Add discard |
| `services/booking-service.ts` | 120 | A | Add discard |
| `services/booking-service.ts` | 245 | A | Add discard |
| `services/booking-service.ts` | 315 | A | Add discard |
| `services/booking-service.ts` | 343 | A | Add discard |
| `services/booking-service.ts` | 363 | B | Extract `user` from result |
| `services/booking-service.ts` | 500 | A | Add discard |
| `services/booking-service.ts` | 537 | A | Add discard |
| `services/booking-service.ts` | 578 | A | Add discard |
| `services/availability-service.ts` | 29 | A | Add discard |
| `services/availability-service.ts` | 38 | A | Add discard |
| `services/availability-service.ts` | 52 | A | Add discard |
| `services/availability-service.ts` | 66 | A | Add discard |
| `services/review-service.ts` | 20 | B | Extract `user` from result |
| `services/report-service.ts` | 34 | A | Add discard |
| `services/cashier-pos-service.ts` | 14 | A | Add discard |
| `services/page-service.ts` | 126 | A | Add discard |
| `services/page-service.ts` | 139 | A | Add discard |
| `services/page-service.ts` | 158 | A | Add discard |

---

## Global Constraints

- `UnauthorizedError` and `ForbiddenError` stay in `lib/errors.ts` — they are still used by `actions/auth-actions.ts` and other action-layer code
- No `revalidatePath` calls (this is a query/permission function, not a mutation)
- TypeScript strict mode must remain clean
- No runtime behavior changes for the happy path (session valid + permission granted → same `SessionUserDTO` returned)

---

## Task 1: Add RequirePermissionResult type and refactor requirePermission

**Files:**
- Modify: `services/permission-service.ts`

- [ ] **Step 1: Add ActionResult import**

At the top of `services/permission-service.ts`, add `ActionResult` to the existing import from `@/lib/utils/action-result`:

```ts
import { ActionResult } from '@/lib/utils/action-result';
```

- [ ] **Step 2: Define RequirePermissionResult type**

After the existing imports and before the `requirePermission` function, add:

```ts
/**
 * Discriminated union returned by requirePermission.
 * - SUCCESS: session valid and permission granted; caller gets the user.
 * - UNAUTHORIZED: no session.
 * - FORBIDDEN: session valid but lacks the permission key.
 */
export type RequirePermissionResult =
  | { type: typeof ActionResult.SUCCESS; user: SessionUserDTO }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string };
```

- [ ] **Step 3: Refactor requirePermission body**

Replace the current function body (lines 14-24):

```ts
export async function requirePermission(key: string): Promise<RequirePermissionResult> {
  const session = await getSessionUserDTO();
  if (!session) {
    return { type: ActionResult.UNAUTHORIZED, message: 'Unauthorized' };
  }
  const perms = await getUserPermissions(session.id);
  if (!hasPermission(perms, key)) {
    return { type: ActionResult.FORBIDDEN, message: `Forbidden: missing permission "${key}"` };
  }
  return { type: ActionResult.SUCCESS, user: session };
}
```

- [ ] **Step 4: Export RequirePermissionResult from the service**

The type needs to be available to callers. Ensure the `export type RequirePermissionResult` line is in `services/permission-service.ts` (it is, from Step 2 above).

- [ ] **Step 5: TypeScript check**

Run:
```bash
npx tsc --noEmit 2>&1 | head -50
```

Expect: Type errors in all 20 call sites (they expect `SessionUserDTO` but now get `RequirePermissionResult`). These are resolved in Tasks 2-8.

---

## Task 2: Update booking-service.ts call sites

**Files:**
- Modify: `services/booking-service.ts`

**Interfaces:**
- Consumes: `RequirePermissionResult` from `services/permission-service.ts`
- Produces: callers extract `user` or handle denial

There are 10 call sites in `services/booking-service.ts`. Read the file to confirm line numbers, then apply per call site:

**Pattern B sites (user extracted) — lines 62, 68, 363:**

Replace each pattern like:
```ts
const user = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
```

With guard-style narrowing:
```ts
const result = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
if (result.type !== ActionResult.SUCCESS) {
  // Handle denial — caller decides what to do
  // For void-gate callers, this would re-throw or return
  // For user-consuming callers, extract the user:
  return result; // propagate denial
}
const user = result.user;
```

**Pattern A sites (no user used) — lines 75, 120, 245, 315, 343, 500, 537, 578:**

Replace:
```ts
await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
```

With:
```ts
const result = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
if (result.type !== ActionResult.SUCCESS) {
  // Permission denied — propagate the denial result
  return result;
}
```

- [ ] **Step: Apply all 10 call site updates to booking-service.ts**

Read `services/booking-service.ts` first. Apply each replacement at the correct line. Use `replace_all: false` for each occurrence since line numbers may shift.

- [ ] **Step: TypeScript check**

Run:
```bash
npx tsc --noEmit 2>&1 | grep "booking-service"
```

Expect: No errors in `booking-service.ts`.

---

## Task 3: Update availability-service.ts call sites

**Files:**
- Modify: `services/availability-service.ts`

**Pattern A only** (4 call sites at lines 29, 38, 52, 66 — no return value used).

Replace each:
```ts
await requirePermission(PERMISSIONS.AVAILABILITY_ALL);
```

With:
```ts
const result = await requirePermission(PERMISSIONS.AVAILABILITY_ALL);
if (result.type !== ActionResult.SUCCESS) {
  return result;
}
```

- [ ] **Step: Apply all 4 call site updates**

Read `services/availability-service.ts` first. Apply each replacement.

- [ ] **Step: TypeScript check**

Run:
```bash
npx tsc --noEmit 2>&1 | grep "availability-service"
```

Expect: No errors in `availability-service.ts`.

---

## Task 4: Update review-service.ts call site

**Files:**
- Modify: `services/review-service.ts`

**Pattern B** (line 20 — `const user = await requirePermission(...)`).

Replace:
```ts
const user = await requirePermission(REVIEW_KEYS.create);
```

With:
```ts
const result = await requirePermission(REVIEW_KEYS.create);
if (result.type !== ActionResult.SUCCESS) {
  return result;
}
const user = result.user;
```

- [ ] **Step: TypeScript check**

Run:
```bash
npx tsc --noEmit 2>&1 | grep "review-service"
```

Expect: No errors in `review-service.ts`.

---

## Task 5: Update report-service.ts call site

**Files:**
- Modify: `services/report-service.ts`

**Pattern A** (line 34 — `await requirePermission(...)`).

Replace:
```ts
await requirePermission(REPORTS_VIEW);
```

With:
```ts
const result = await requirePermission(REPORTS_VIEW);
if (result.type !== ActionResult.SUCCESS) {
  return result;
}
```

- [ ] **Step: TypeScript check**

Run:
```bash
npx tsc --noEmit 2>&1 | grep "report-service"
```

Expect: No errors in `report-service.ts`.

---

## Task 6: Update cashier-pos-service.ts call site

**Files:**
- Modify: `services/cashier-pos-service.ts`

**Pattern A** (line 14 — `await requirePermission(...)`).

Replace:
```ts
await requirePermission(PERMISSIONS.CASHIER_ACCESS);
```

With:
```ts
const result = await requirePermission(PERMISSIONS.CASHIER_ACCESS);
if (result.type !== ActionResult.SUCCESS) {
  return result;
}
```

- [ ] **Step: TypeScript check**

Run:
```bash
npx tsc --noEmit 2>&1 | grep "cashier-pos-service"
```

Expect: No errors in `cashier-pos-service.ts`.

---

## Task 7: Update page-service.ts call sites

**Files:**
- Modify: `services/page-service.ts`

**Pattern A only** (lines 126, 139, 158 — no return value used).

Replace each:
```ts
await requirePermission(PERMISSIONS.PAGES_ALL);
// and
await requirePermission(PERMISSIONS.RBAC_ALL);
```

With:
```ts
const result = await requirePermission(PERMISSIONS.PAGES_ALL);
if (result.type !== ActionResult.SUCCESS) {
  return result;
}
```

(Repeat for each call site with the appropriate permission constant.)

- [ ] **Step: TypeScript check**

Run:
```bash
npx tsc --noEmit 2>&1 | grep "page-service"
```

Expect: No errors in `page-service.ts`.

---

## Task 8: Final TypeScript and lint check

- [ ] **Step: Full TypeScript check**

Run:
```bash
npx tsc --noEmit 2>&1
```

Expect: No errors. (Pre-existing errors in other files are out of scope.)

- [ ] **Step: Lint check**

Run:
```bash
npm run lint 2>&1 | grep -E "(permission-service|booking-service|availability-service|review-service|report-service|cashier-pos-service|page-service)"
```

Expect: No new lint errors in the modified files.

- [ ] **Step: Commit**

```bash
git add services/permission-service.ts services/booking-service.ts services/availability-service.ts services/review-service.ts services/report-service.ts services/cashier-pos-service.ts services/page-service.ts
git commit -m "refactor(services): requirePermission returns RequirePermissionResult instead of throwing"
```

---

## Self-Review

**1. Spec coverage:**
- `requirePermission` no longer throws → Task 1 (function body change)
- Discriminated union return type → Task 1 (type definition)
- All 20 call sites updated → Tasks 2-7
- TypeScript clean → Task 8

**2. Placeholder scan:** No TBDs, all code shown verbatim, all line numbers relative to current state.

**3. Type consistency:**
- `RequirePermissionResult` uses `ActionResult.SUCCESS` / `UNAUTHORIZED` / `FORBIDDEN` constants — matches `ActionResult` in `lib/utils/action-result.ts`
- `user: SessionUserDTO` matches `SessionUserDTO` from `data/auth.ts`
- `message: string` matches the `message` field convention in `BaseActionResult`
- All callers use `result.type !== ActionResult.SUCCESS` guard pattern — consistent

**4. Propagation decision:** Call sites that previously "swallowed" the throw (Pattern A, no return value) now `return result` to propagate the denial up. This is the correct behavior — callers of these service functions (server actions or page components) need to know when auth was denied. If a caller previously relied on the throw being swallowed silently, that behavior changes — but silent auth-denial swallows were a bug, not a feature.

---

Plan complete and saved to `docs/superpowers/plans/2026-08-18-require-permission-return-result-refactor.md`.

**Two execution options:**

1. **Subagent-Driven (recommended)** — I dispatch a fresh subagent per task (8 tasks), review between tasks, fast iteration
2. **Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**
