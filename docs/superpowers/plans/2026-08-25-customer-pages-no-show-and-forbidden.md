# Customer Pages — Auto No-Show + FORBIDDEN Branches Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Verify the auto no-show of stale CONFIRMED bookings on `/customer/bookings`, and add a defensive `FORBIDDEN` branch to both `/customer` and `/customer/bookings` so the pages fail safely if the service layer ever returns a forbidden result.

**Architecture:** Two pages, two services, one shared pattern. The auto no-show logic already lives in `services/customer-booking-service.ts:28-31` (it calls `findExpiredConfirmedBookingsByUserId` and `markBookingsNoShowByIds` inline). This plan verifies that the existing implementation matches the todo spec, then adds defensive `FORBIDDEN` branches to both page files that mirror the pattern in `app/(protected)/admin/page.tsx:36-43`. The branches are unreachable at runtime (the protected layout's `requirePageAccess` already gates the page), but they protect the page against future service contract changes and document the contract for readers.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Prisma, date-fns / `@date-fns/tz`.

**Spec:** `tmp/todo/notes.md` (Tasks 2 and 3 — auto no-show + `FORBIDDEN` branches).

## Global Constraints

- Follow the precedent in `docs/superpowers/plans/2026-08-24-courts-past-time-slots.md` — atomic single-file modifications, no new files, no new dependencies.
- Follow `docs/notes/layered-architecture.md` — page → service → data. Pages consume services; services orchestrate data. Don't add logic to the page that belongs in the service.
- The `customer-booking-service` and `customer-dashboard-service` do NOT include `ForbiddenResult` in their return unions. Adding a `FORBIDDEN` branch is defense-in-depth (matches `admin/page.tsx:36-43`); the branch is unreachable at runtime today.
- `app/(protected)/customer/error.tsx` is a generic "Something went wrong" boundary that does NOT special-case `ForbiddenPageError` (only `app/(protected)/admin/error.tsx:49` does). Throwing `ForbiddenPageError` from a customer page will currently fall through to the generic "Try again" UI. This is acceptable per the notes' "match the surrounding code's idiom" rule — customer pages don't have a specialized forbidden UI today.
- Use the existing `ActionResult` discriminator from `utils/action-result.ts` (line 11). Don't invent a new result type.
- All times in PHT (use existing `getCurrentPhtHour` / `isToday` helpers from `utils/operating-hours-pht.ts` and `date-fns`).
- Braces on every `if` (Prettier default `curly` setting).
- No `useMemo` for cheap computations. No new client state.

---

## File Structure

| File                                         | Change | Responsibility                                                                                                                     |
| -------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `app/(protected)/customer/page.tsx`          | Modify | Add `FORBIDDEN` defensive branch before the existing `UNEXPECTED` branch.                                                          |
| `app/(protected)/customer/bookings/page.tsx` | Modify | Add `FORBIDDEN` defensive branch before the existing `UNEXPECTED` branch.                                                          |
| `services/customer-booking-service.ts`       | Verify | No change expected — confirm the existing `findExpiredConfirmedBookingsByUserId` + `markBookingsNoShowByIds` calls match the spec. |
| _(no new files)_                             | —      | No new files.                                                                                                                      |

Both pages stay thin server components. The service layer is the source of truth for the no-show behavior; the page only adds the missing `FORBIDDEN` branch.

---

## Task 1: Verify auto no-show on `/customer/bookings`

**Files:**

- Read-only verification: `services/customer-booking-service.ts:17-50`
- Read-only verification: `data/booking-dto.ts:523-580` (the `findExpiredConfirmedBookingsByUserId` DTO)
- Read-only verification: `data/booking-dto.ts:1023-1031` (the `markBookingsNoShowByIds` DTO)

**Why this task is verify-only:** Reading the existing service code is the only way to confirm the auto no-show is wired up correctly. The notes describe the behavior the user wants; the code already implements it. A passing review here means the todo's Task 2 is done without any code change.

- [ ] **Step 1: Confirm the service calls the expired-bookings query**

Open `services/customer-booking-service.ts:17-50` and check that:

- Line 28: `const expired = await findExpiredConfirmedBookingsByUserId(user.id);` is present
- Line 29: `if (expired.length > 0)` guard
- Line 30: `await markBookingsNoShowByIds(expired.map((b) => b.id));` is present
- Lines run BEFORE the `findCustomerBookings(user.id)` call on line 33

Expected: all four pieces are present in the order described. The order matters — we want the no-show write to happen before the read so the user sees the up-to-date group.

- [ ] **Step 2: Confirm the DTO query targets stale CONFIRMED bookings**

Open `data/booking-dto.ts:523-580` and check that `findExpiredConfirmedBookingsByUserId`:

- Filters `status: BookingStatus.CONFIRMED` (line 539, 562)
- Filters by `profile: { userId }` so it scopes to one user (line 540, 563)
- Handles both legs — past-dated rows AND today's rows past their `endTime` (lines 537-572)
- Uses PHT-anchored date math (lines 527-534, 558)

Expected: both legs present, PHT math correct, user scope enforced. This is the same two-leg pattern used elsewhere in the codebase.

- [ ] **Step 3: Confirm the no-show write is idempotent**

Open `data/booking-dto.ts:1023-1031` and check that `markBookingsNoShowByIds`:

- No-ops when `bookingIds.length === 0` (line 1025)
- Uses `updateMany` (line 1027), not per-row updates
- Sets `status: BookingStatus.NO_SHOW, checkedInAt: null` (line 1029)

Expected: all three checks pass. The empty-array early return means a customer with no stale bookings still gets a fast path; the `updateMany` keeps the call to a single SQL round-trip; the `checkedInAt: null` matches the cashier's `markBookingNoShow` behavior (line 1015) so a re-run lands in the same final state.

- [ ] **Step 4: Document the verification in the commit message**

```bash
git status
# expected: no changes (everything in this task is verify-only)
```

If `git status` shows modified files in the worktree, the engineer should stop and check whether the implementation matches the spec before continuing. Otherwise:

```bash
# No commit needed — Task 1 is a verification step, not a code change.
```

- [ ] **Step 5: Move on to Task 2**

The auto no-show wiring is already in place. Tasks 2 and 3 are the actual code changes.

---

## Task 2: Add `FORBIDDEN` defensive branch to `/customer/bookings`

**Files:**

- Modify: `app/(protected)/customer/bookings/page.tsx` (add branch between lines 9 and 11)

**Interfaces:**

- Consumes:
  - `result: GetCustomerBookingsPageResult` from `await getCustomerBookingsPageData()` (line 9). The type is `SuccessResult<CustomerBookingsPageData> | UnexpectedResult` — `FORBIDDEN` is NOT in the union.
  - `ActionResult.FORBIDDEN` from `@/utils/action-result` (already imported as `ActionResult` on line 2).
- Produces:
  - A new branch in the page that throws an `Error` with `name: 'ForbiddenPageError'` if `result.type` ever matches `FORBIDDEN`. The branch is unreachable today; it documents the contract.

**Why this task shape:** The notes at `tmp/todo/notes.md:42-45` flag this page as "only branches on `UNEXPECTED`; add FORBIDDEN branch." The pattern already exists in `app/(protected)/admin/page.tsx:36-43`. Folding this into one task — single file, three lines of code + a comment — is the right granularity.

- [ ] **Step 1: Open the file and find the existing branches**

Open `app/(protected)/customer/bookings/page.tsx` and locate lines 9-13:

```ts
const result = await getCustomerBookingsPageData();

if (result.type === ActionResult.UNEXPECTED) {
  throw new Error(result.message);
}
```

The new `FORBIDDEN` branch goes BETWEEN the `getCustomerBookingsPageData()` call (line 9) and the `UNEXPECTED` branch (line 11). Order matches the admin pattern (UNAUTHORIZED → FORBIDDEN → UNEXPECTED).

- [ ] **Step 2: Add the `FORBIDDEN` branch with a comment**

Insert the following block between line 10 and line 11:

```ts
// FORBIDDEN is unreachable here: the protected layout's `requirePageAccess`
// already redirected unauthenticated/unauthorized users. The service returns
// only SUCCESS or UNEXPECTED. Defensive throw matches the admin dashboard
// pattern (`app/(protected)/admin/page.tsx:36-43`) so the page fails safely
// if the service contract ever changes to return FORBIDDEN.
if (result.type === ActionResult.FORBIDDEN) {
  throw Object.assign(new Error(result.message), {
    name: 'ForbiddenPageError',
  });
}
```

The final file (lines 9-19) should read:

```ts
const result = await getCustomerBookingsPageData();

// FORBIDDEN is unreachable here: the protected layout's `requirePageAccess`
// already redirected unauthenticated/unauthorized users. The service returns
// only SUCCESS or UNEXPECTED. Defensive throw matches the admin dashboard
// pattern (`app/(protected)/admin/page.tsx:36-43`) so the page fails safely
// if the service contract ever changes to return FORBIDDEN.
if (result.type === ActionResult.FORBIDDEN) {
  throw Object.assign(new Error(result.message), {
    name: 'ForbiddenPageError',
  });
}

if (result.type === ActionResult.UNEXPECTED) {
  throw new Error(result.message);
}
```

- [ ] **Step 3: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS. The branch narrows `result.type` to `'unexpected'` after the `FORBIDDEN` check, so the existing `if (result.type === ActionResult.UNEXPECTED)` line still type-checks. If TypeScript flags the `FORBIDDEN` comparison as "unreachable" or "always false," ignore the warning (it IS always false today, that's the point) — but if it errors, ensure the import of `ActionResult` is intact on line 2.

- [ ] **Step 4: Run lint**

Run: `npm run lint`
Expected: PASS. The added block has braces, the comment is above the branch, the throw uses `Object.assign` like the admin page.

- [ ] **Step 5: Commit**

```bash
git add app/\(protected\)/customer/bookings/page.tsx
git commit -m "feat(customer): add defensive FORBIDDEN branch to /customer/bookings"
```

---

## Task 3: Add `FORBIDDEN` defensive branch to `/customer`

**Files:**

- Modify: `app/(protected)/customer/page.tsx` (add branch between lines 14 and 18)

**Interfaces:**

- Consumes:
  - `result: GetCustomerDashboardResult` from `await getCustomerDashboardData()` (line 12). The type is `SuccessResult<NextBookingData> | UnauthorizedResult | UnexpectedResult` — `FORBIDDEN` is NOT in the union.
  - `ActionResult.FORBIDDEN` from `@/utils/action-result` (already imported as `ActionResult` on line 9).
- Produces:
  - A new branch in the page that throws an `Error` with `name: 'ForbiddenPageError'` if `result.type` ever matches `FORBIDDEN`.

**Why this task shape:** The notes at `tmp/todo/notes.md:43` flag this page as "currently only branches on `UNAUTHORIZED` + `UNEXPECTED`; add FORBIDDEN branch." Same pattern as Task 2, but the page already has an `UNAUTHORIZED` branch (line 14) so the new `FORBIDDEN` branch slots in between that and the existing `UNEXPECTED` branch (line 18).

- [ ] **Step 1: Open the file and find the existing branches**

Open `app/(protected)/customer/page.tsx` and locate lines 11-20:

```ts
export default async function CustomerDashboardPage() {
  const result = await getCustomerDashboardData();

  if (result.type === ActionResult.UNAUTHORIZED) {
    throw new Error(result.message);
  }

  if (result.type === ActionResult.UNEXPECTED) {
    throw new Error(result.message);
  }
```

The new `FORBIDDEN` branch goes BETWEEN the `UNAUTHORIZED` block (lines 14-16) and the `UNEXPECTED` block (lines 18-20). Order matches the admin pattern (UNAUTHORIZED → FORBIDDEN → UNEXPECTED).

- [ ] **Step 2: Add the `FORBIDDEN` branch with a comment**

Insert the following block between line 16 and line 18:

```ts
// FORBIDDEN is unreachable here: the protected layout's `requirePageAccess`
// already redirected unauthenticated/unauthorized users. The service returns
// only SUCCESS, UNAUTHORIZED, or UNEXPECTED. Defensive throw matches the
// admin dashboard pattern (`app/(protected)/admin/page.tsx:36-43`) so the
// page fails safely if the service contract ever changes to return FORBIDDEN.
if (result.type === ActionResult.FORBIDDEN) {
  throw Object.assign(new Error(result.message), {
    name: 'ForbiddenPageError',
  });
}
```

The final file (lines 11-26) should read:

```ts
export default async function CustomerDashboardPage() {
  const result = await getCustomerDashboardData();

  if (result.type === ActionResult.UNAUTHORIZED) {
    throw new Error(result.message);
  }

  // FORBIDDEN is unreachable here: the protected layout's `requirePageAccess`
  // already redirected unauthenticated/unauthorized users. The service returns
  // only SUCCESS, UNAUTHORIZED, or UNEXPECTED. Defensive throw matches the
  // admin dashboard pattern (`app/(protected)/admin/page.tsx:36-43`) so the
  // page fails safely if the service contract ever changes to return FORBIDDEN.
  if (result.type === ActionResult.FORBIDDEN) {
    throw Object.assign(new Error(result.message), {
      name: 'ForbiddenPageError',
    });
  }

  if (result.type === ActionResult.UNEXPECTED) {
    throw new Error(result.message);
  }
```

- [ ] **Step 3: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS. Same as Task 2 — the new branch is unreachable at runtime but the code compiles cleanly. If TypeScript flags the `FORBIDDEN` comparison as a type error, the import of `ActionResult` (line 9) is intact.

- [ ] **Step 4: Run lint**

Run: `npm run lint`
Expected: PASS. Same reasoning as Task 2.

- [ ] **Step 5: Commit**

```bash
git add app/\(protected\)/customer/page.tsx
git commit -m "feat(customer): add defensive FORBIDDEN branch to /customer"
```

---

## Self-Review

**1. Spec coverage:**

- `tmp/todo/notes.md:17-30` — Task 2 (auto no-show on `/customer/bookings`): covered by **Task 1** (verify-only — the implementation already exists at `services/customer-booking-service.ts:28-31`).
- `tmp/todo/notes.md:42-45` — Task 3 (FORBIDDEN branch on `app/(protected)/customer/bookings/page.tsx`): covered by **Task 2**.
- `tmp/todo/notes.md:43` — Task 3 (FORBIDDEN branch on `app/(protected)/customer/page.tsx`): covered by **Task 3**.

No spec gaps.

**2. Placeholder scan:** No "TBD", "TODO", "implement later", "fill in details", or vague "similar to Task N" cross-references. Every code block is the actual final code, not a sketch.

**3. Type consistency:** Both tasks reference the same `ActionResult.FORBIDDEN` constant from `utils/action-result.ts:15`. The `Object.assign(new Error(result.message), { name: 'ForbiddenPageError' })` shape matches `admin/page.tsx:32-43` exactly. The branch placement (between the prior branches and the `UNEXPECTED` branch) matches the admin pattern.

No issues found.
