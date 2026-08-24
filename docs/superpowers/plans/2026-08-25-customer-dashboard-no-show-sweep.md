# Customer Dashboard Auto No-Show Sweep — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mark stale CONFIRMED bookings as `NO_SHOW` inline whenever a customer loads `/customer`, so the no-show sweep runs on every dashboard hit — not just on `/customer/bookings`.

**Architecture:** Service-layer change in one file. Copy the exact four-line no-show pattern already used in `services/customer-booking-service.ts:32-35` into `services/customer-dashboard-service.ts` (after the session check, before the existing `Promise.all` of dashboard DTOs). The DTOs (`findExpiredConfirmedBookingsByUserId` + `markBookingsNoShowByIds`) already exist in `data/booking-dto.ts:523-584` and `:1023-1031` — no DTO or data-layer changes needed. Same one-round-trip semantics, same idempotent `updateMany` write, same `Promise.all`-friendly sequencing.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Prisma, `@date-fns/tz`.

**Spec:** `tmp/todo/notes.md` (Task 2 — "Auto no-show stale CONFIRMED bookings"; the user-requested extension is to also run on the dashboard service).

## Global Constraints

- Follow the precedent in `docs/superpowers/plans/2026-08-25-customer-pages-no-show-and-forbidden.md` — atomic single-file modification, no new files, no new dependencies.
- Follow `docs/notes/layered-architecture.md` — services orchestrate DTOs. Don't bypass the DTO layer by calling `prisma.booking.findMany` directly from the service.
- Reuse `findExpiredConfirmedBookingsByUserId(userId)` and `markBookingsNoShowByIds(ids)` from `data/booking-dto.ts`. Both functions are user-scoped (the expired finder filters by `profile: { userId }`) so re-using them in the dashboard service is safe — no cross-user leakage.
- Braces on every `if` (Prettier default `curly`).
- The existing `try/catch` in `getCustomerDashboardData` (line 30-72) already converts any DTO throw into `UNEXPECTED` — no extra error handling needed.
- Keep the order: session check → **no-show sweep** → existing `Promise.all` of `findCustomerNextBooking` + `findCustomerPendingReviewCourts`. The no-show write must run BEFORE the dashboard reads so `NextBookingCard` doesn't surface a just-expired booking.

---

## File Structure

| File                                     | Change | Responsibility                                                                                    |
| ---------------------------------------- | ------ | ------------------------------------------------------------------------------------------------- |
| `services/customer-dashboard-service.ts` | Modify | Add the no-show sweep between the session check and the existing `Promise.all` of dashboard DTOs. |
| _(no new files)_                         | —      | All DTOs already exist in `data/booking-dto.ts`.                                                  |

The change is one file because:

- The DTOs (`findExpiredConfirmedBookingsByUserId`, `markBookingsNoShowByIds`) are already implemented, tested at the data layer, and scoped to a single user.
- The exact same pattern already lives in `services/customer-booking-service.ts:32-35` — the dashboard service is a parallel caller.
- No page change is needed: the dashboard page (`app/(protected)/customer/page.tsx`) already calls `getCustomerDashboardData` and renders whatever the service returns.

---

## Task 1: Add the no-show sweep to `getCustomerDashboardData`

**Files:**

- Modify: `services/customer-dashboard-service.ts` (imports at lines 4-7; service body at lines 30-72)

**Interfaces:**

- Consumes:
  - `userResult.id: string` from `getSessionUserDTO()` (line 32) — already available after the early-return on `!userResult`.
  - `findExpiredConfirmedBookingsByUserId(userId: string): Promise<{ id: string }[]>` from `@/data/booking-dto` — already exists at `data/booking-dto.ts:523`.
  - `markBookingsNoShowByIds(bookingIds: string[]): Promise<void>` from `@/data/booking-dto` — already exists at `data/booking-dto.ts:1023`.
- Produces:
  - `getCustomerDashboardData` now performs a no-show sweep on the user's stale CONFIRMED bookings before computing the dashboard. Same return type (`GetCustomerDashboardResult`); same `SUCCESS` payload shape.

**Why this task shape:** The change is mechanical — three import additions, four lines of orchestration code, no DTO work. Folding it into one task keeps the diff atomic and reviewable. The semantics (which bookings, which status transition, which scoping) are already proven in `customer-booking-service.ts:32-35`, so the plan's "spec" is that exact block copied verbatim.

- [ ] **Step 1: Add the DTO imports**

Open `services/customer-dashboard-service.ts` and replace the existing DTO import block (lines 4-7):

```ts
import {
  findCustomerNextBooking,
  findCustomerPendingReviewCourts,
} from '@/data/booking-dto';
```

with:

```ts
import {
  findCustomerNextBooking,
  findCustomerPendingReviewCourts,
  findExpiredConfirmedBookingsByUserId,
  markBookingsNoShowByIds,
} from '@/data/booking-dto';
```

- [ ] **Step 2: Add the no-show sweep after the session check**

In the same file, locate the block at lines 32-39:

```ts
    const userResult = await getSessionUserDTO();
    if (!userResult) {
      return {
        type: ActionResult.UNAUTHORIZED,
        data: null,
        message: 'Please log in to view your dashboard.',
      };
    }

    const [nextBooking, pendingReviewCourts] = await Promise.all([
```

Insert the no-show sweep between line 39 (the closing `}` of the session-check block) and line 41 (the existing `Promise.all`):

```ts
    const expired = await findExpiredConfirmedBookingsByUserId(userResult.id);
    if (expired.length > 0) {
      await markBookingsNoShowByIds(expired.map((b) => b.id));
    }

    const [nextBooking, pendingReviewCourts] = await Promise.all([
```

The final service body (lines 32-48) should read:

```ts
const userResult = await getSessionUserDTO();
if (!userResult) {
  return {
    type: ActionResult.UNAUTHORIZED,
    data: null,
    message: 'Please log in to view your dashboard.',
  };
}

const expired = await findExpiredConfirmedBookingsByUserId(userResult.id);
if (expired.length > 0) {
  await markBookingsNoShowByIds(expired.map((b) => b.id));
}

const [nextBooking, pendingReviewCourts] = await Promise.all([
  findCustomerNextBooking(userResult.id),
  findCustomerPendingReviewCourts(userResult.id, new Date()),
]);
```

- [ ] **Step 3: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS. The new lines use functions and types that are already exported from `@/data/booking-dto`. No new types, no new imports beyond what Step 1 added.

- [ ] **Step 4: Run lint**

Run: `npm run lint 2>&1 | grep customer-dashboard-service`
Expected: empty output (no lint errors on the modified file). Pre-existing lint errors in other files are out of scope for this plan.

- [ ] **Step 5: Commit**

```bash
git add services/customer-dashboard-service.ts
git commit -m "feat(customer): run no-show sweep on dashboard load"
```

---

## Self-Review

**1. Spec coverage:**

- `tmp/todo/notes.md:17-30` — Task 2 specifies "fetch this user's stale CONFIRMED bookings (status CONFIRMED, startTime in the past)" and "for each stale booking, call `markBookingNoShow(referenceNumber)`". The plan uses `findExpiredConfirmedBookingsByUserId` + `markBookingsNoShowByIds` (the bulk version) — semantically equivalent, single round-trip, and already proven in `customer-booking-service.ts:32-35`. Spec covered.
- User-requested extension: "we need to write it up to add no show if book is past" on the dashboard service — covered by the single task that targets `getCustomerDashboardData`.

No spec gaps.

**2. Placeholder scan:** No "TBD", "TODO", "implement later", or vague "similar to Task N" cross-references. The Step 2 code block is the actual final code, copied from the existing bookings-service precedent.

**3. Type consistency:** `findExpiredConfirmedBookingsByUserId` and `markBookingsNoShowByIds` are imported from `@/data/booking-dto` — the exact same import path the bookings service uses (`services/customer-booking-service.ts:11-12`). The `userResult.id` field is the same shape both services use. No signature mismatches.

No issues found.
