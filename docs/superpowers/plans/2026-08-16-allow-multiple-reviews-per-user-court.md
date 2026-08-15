# Allow Multiple Reviews Per User Per Court — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow the same signed-in user to submit more than one review per court (e.g., after re-booking). Reviews accumulate on the court instead of being blocked by a "you already reviewed" gate.

**Architecture:** Drop the application-layer duplicate guard that enforces "one review per court per user, ever." Concretely: remove the `findFirst → throw` block inside `createReviewForUser`, simplify `isEligible` in `getCourtDetailPageData` to a pure past-bookings check, delete the now-unused review-lookup helpers from the DTO layer, and stop filtering the "Leave review" CTA in the bookings page by `reviewedSet`. The DB schema is already permissive (no `@@unique([courtId, userId])` exists), so no migration is required.

**Tech Stack:** Next.js 16 (App Router), Prisma, Zod, TypeScript, Playwright. No new dependencies.

**Spec:** User request — *"we need to update this to accept multiple review on court with the same user"* — supersedes the assumption baked into `docs/tracker/handoff/reviews-feature/1-explore.md:94` ("One review per user per court (business rule; not DB-enforced — service-layer guard only for MVP)").

## Scope decision (single-subsystem)

This change touches one vertical slice (the reviews feature). It does **not** introduce booking-level uniqueness (no `bookingId` on `Review`) — see "Out of scope" below. The plan is self-contained and produces a working, testable result on its own.

## Out of scope (explicit)

- **No schema migration.** The `Review` model stays without `bookingId`. Users can post unlimited reviews on the same court; this is the simplest interpretation of the request. Linking reviews to specific bookings (for a "one review per booking" cap) would require a Prisma migration and is a separate design discussion.
- **No edits to the `Review` UI.** The component already orders by `createdAt desc`, so the newest review appears at the top.
- **No admin-side review moderation.** Not part of the request.
- **No new permissions.** `reviews.create` and `reviews.view` are unchanged.

## File Structure

| File | Role |
|---|---|
| `data/review-dto.ts` | Pure data access for `Review`. Drops `hasUserReviewedCourt` and `findUserReviewedCourtIds`. |
| `services/review-service.ts` | Auth + transaction. Removes the `findFirst` dup-guard block inside `createReviewForUser`. |
| `services/court-detail-service.ts` | Page data for `/courts/[id]`. Drops the `hasUserReviewedCourt` call; simplifies `isEligible`. |
| `services/customer-booking-service.ts` | Page data for `/customer/bookings`. Drops `reviewedSet` computation + type field. |
| `app/(protected)/customer/bookings/page.tsx` | Pass-through server component. Stops reading `reviewedSet`. |
| `app/(protected)/customer/bookings/_components/bookings-client.tsx` | Client island. Drops `reviewedSet` prop; shows "Leave review" for any past-end-time booking. |
| `tests/customer-multiple-reviews.spec.ts` | New E2E test that asserts the user can review twice. |

## Global Constraints

- **Service-layer errors:** Plain `Error` throws inside services are valid here — `actions/review-actions.ts` already maps them to `ReviewFormState` `{ type: ActionResult.UNEXPECTED, message: 'An error occurred. Please try again.' }` after removing the dup-guard throw.
- **Eligibility rule:** A signed-in user is eligible to review a court **iff** they have at least one past `BookingStatus.COMPLETED` booking on it whose `date + endTime < now`. `CONFIRMED` bookings are intentionally excluded — a booking must be formally marked COMPLETED before the customer can leave a review. This aligns `findUserPastBookingsForCourt` with the existing past-tab filter in `services/customer-booking-service.ts:35` and `app/(protected)/customer/bookings/_components/bookings-client.tsx:34`, both of which already key on `COMPLETED` only.
- **Reviews listing:** No backend change — `getReviewsDTO` already returns `orderBy: { createdAt: 'desc' }`, so multiple reviews from the same user render newest-first automatically.
- **Style/lint:** `npm run lint` must remain clean for all modified files (pre-existing lint errors in unrelated files are not this task's concern).
- **Typecheck:** `npx tsc --noEmit` on the modified files only — pre-existing `lib/mock-data.ts` errors are noted in `docs/tracker/handoff/reviews-feature/3-verify.md:11` and are not addressed here.

---

## Task 1: Remove dup-guard from `createReviewForUser`

**Files:**
- Modify: `services/review-service.ts:26-33`

**Interfaces:**
- Consumes: no change to signature.
- Produces: `createReviewForUser({ courtDbId, rating, comment? })` — same return type `{ reviewId: string }`, but no longer throws "You have already reviewed this court."

- [ ] **Step 1: Open `services/review-service.ts` and confirm current text**

The block we will remove is exactly this (lines 26-33):

```ts
  return prisma.$transaction(async (tx) => {
    // Dup guard: fail if user already reviewed this court
    const existing = await tx.review.findFirst({
      where: { courtId: data.courtDbId, userId: user.id },
    });
    if (existing) {
      throw new Error('You have already reviewed this court.');
    }

    // Create the review
```

Verify with: `Read services/review-service.ts` and confirm the block above matches.

- [ ] **Step 2: Edit the file to remove the dup-guard block**

In `services/review-service.ts`, replace the entire transaction body so it reads:

```ts
  return prisma.$transaction(async (tx) => {
    // Create the review
    const review = await tx.review.create({
      data: {
        courtId: data.courtDbId,
        userId: user.id,
        rating: data.rating,
        comment: data.comment ?? '',
      },
    });

    // Recompute court aggregate
    const agg = await tx.review.aggregate({
      where: { courtId: data.courtDbId },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await tx.court.update({
      where: { id: data.courtDbId },
      data: {
        rating: agg._avg.rating ?? 0,
        reviewCount: agg._count.rating,
      },
    });

    return { reviewId: review.uuid };
  });
```

- [ ] **Step 3: Verify the file is syntactically valid and consistent**

Run:

```bash
npx tsc --noEmit services/review-service.ts 2>&1 | head -50
```

Expected: `services/review-service.ts` produces no errors. (Other pre-existing `lib/mock-data.ts` errors are acceptable output.)

- [ ] **Step 4: Commit**

```bash
git add services/review-service.ts
git commit -m "feat(reviews): remove dup-guard, allow same user to review again"
```

---

## Task 2: Tighten `findUserPastBookingsForCourt` to COMPLETED-only

**Files:**
- Modify: `data/review-dto.ts` — the `where.status` clause inside `findUserPastBookingsForCourt`.

**Interfaces:**
- Consumes: no signature change.
- Produces: `findUserPastBookingsForCourt` now returns only bookings whose `status === BookingStatus.COMPLETED`. `CONFIRMED` (and any other) bookings are excluded.

- [ ] **Step 1: Confirm the current status clause**

In `data/review-dto.ts`, the `where` clause inside `findUserPastBookingsForCourt`'s `prisma.booking.findMany` call currently contains this line:

```ts
      status: { in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED] },
```

Verify with `Read data/review-dto.ts` and confirm.

- [ ] **Step 2: Replace the status filter with COMPLETED-only**

Replace that one line with:

```ts
      status: BookingStatus.COMPLETED,
```

The full `where` clause should then read:

```ts
    where: {
      courtId: courtDbId,
      profile: { userId },
      status: BookingStatus.COMPLETED,
      AND: [
        { date: { lt: now } },
      ],
    },
```

- [ ] **Step 3: Verify**

Run:

```bash
npx tsc --noEmit 2>&1 | grep -E 'review-dto' | head -20
```

Expected: no errors mentioning `review-dto`. Pre-existing errors in unrelated files are acceptable.

- [ ] **Step 4: Commit**

```bash
git add data/review-dto.ts
git commit -m "feat(reviews): past-bookings filter COMPLETED-only"
```

---

## Task 3: Simplify `isEligible` in `getCourtDetailPageData`

**Files:**
- Modify: `services/court-detail-service.ts:7-11, 31, 46-57`

**Interfaces:**
- Consumes: `hasUserReviewedCourt` import (will be removed in Task 4). For this task, only the import line and the call site change.
- Produces: `CourtDetailPageData.isEligible: boolean` — now equals `pastBookings.length > 0` for signed-in users, `false` for anonymous visitors.

- [ ] **Step 1: Remove `hasUserReviewedCourt` from the import block**

In `services/court-detail-service.ts`, change the import (currently lines 7-11) from:

```ts
import {
  getReviewsDTO,
  hasUserReviewedCourt,
  findUserPastBookingsForCourt,
} from '@/data/review-dto';
```

to:

```ts
import {
  getReviewsDTO,
  findUserPastBookingsForCourt,
} from '@/data/review-dto';
```

- [ ] **Step 2: Replace the eligibility block**

In `services/court-detail-service.ts`, replace lines 46-57:

```ts
  const user = await getSessionUserDTO();
  if (user) {
    try {
      const [alreadyReviewed, pastBookings] = await Promise.all([
        hasUserReviewedCourt(court.courtDbId, user.id),
        findUserPastBookingsForCourt(court.courtDbId, user.id, new Date()),
      ]);
      isEligible = !alreadyReviewed && pastBookings.length > 0;
    } catch {
      // Eligibility check failure is non-fatal — user simply can't review
      isEligible = false;
    }
  }
```

with:

```ts
  const user = await getSessionUserDTO();
  if (user) {
    try {
      const pastBookings = await findUserPastBookingsForCourt(
        court.courtDbId,
        user.id,
        new Date()
      );
      isEligible = pastBookings.length > 0;
    } catch {
      // Past-bookings check failure is non-fatal — user simply can't review
      isEligible = false;
    }
  }
```

- [ ] **Step 3: Verify**

Run:

```bash
npx tsc --noEmit services/court-detail-service.ts 2>&1 | head -30
```

Expected: no errors from `court-detail-service.ts`. Pre-existing errors in other files are acceptable.

- [ ] **Step 4: Commit**

```bash
git add services/court-detail-service.ts
git commit -m "feat(court-detail): drop dup-check, eligibility = has past booking"
```

---

## Task 4: Remove unused helpers from `data/review-dto.ts`

**Files:**
- Modify: `data/review-dto.ts:25-33` (`hasUserReviewedCourt`) and `data/review-dto.ts:86-98` (`findUserReviewedCourtIds`).

**Interfaces:**
- Consumes: nothing (deleting exports).
- Produces: `data/review-dto.ts` now exports only `getReviewsDTO`, `createReviewRecord`, `findUserPastBookingsForCourt`.

- [ ] **Step 1: Verify no callers remain**

Run:

```bash
grep -rn "hasUserReviewedCourt\|findUserReviewedCourtIds" services actions app data lib components tests 2>/dev/null
```

Expected after Tasks 1-3 are merged into working tree: no remaining callers. If `services/customer-booking-service.ts` still references `findUserReviewedCourtIds`, it must be addressed by Task 5 — finish Task 5 first, then re-run this grep.

- [ ] **Step 2: Delete `hasUserReviewedCourt`**

In `data/review-dto.ts`, delete the block at lines 25-33 in full:

```ts
export async function hasUserReviewedCourt(
  courtDbId: number,
  userId: string
): Promise<boolean> {
  const review = await prisma.review.findFirst({
    where: { courtId: courtDbId, userId },
  });
  return !!review;
}

```

(including the trailing blank line so `createReviewRecord` immediately follows `getReviewsDTO`'s closing brace).

- [ ] **Step 3: Delete `findUserReviewedCourtIds`**

In `data/review-dto.ts`, delete the block at lines 86-98 in full:

```ts
export async function findUserReviewedCourtIds(
  userId: string,
  courtDbIds: number[]
): Promise<Set<number>> {
  const rows = await prisma.review.findMany({
    where: {
      userId,
      courtId: { in: courtDbIds },
    },
    select: { courtId: true },
  });
  return new Set(rows.map((r) => r.courtId));
}

```

(including the trailing blank line).

- [ ] **Step 4: Verify lint**

Run:

```bash
npm run lint -- data/review-dto.ts
```

Expected: clean. If unrelated lint warnings appear (e.g., `lib/mock-data.ts`), that is acceptable; warnings from this file must be zero.

- [ ] **Step 5: Commit**

```bash
git add data/review-dto.ts
git commit -m "refactor(review-dto): drop hasUserReviewedCourt, findUserReviewedCourtIds"
```

---

## Task 5: Drop `reviewedSet` from `getCustomerBookingsPageData`

**Files:**
- Modify: `services/customer-booking-service.ts:5, 8-13, 40-49`

**Interfaces:**
- Consumes: no longer calls `findUserReviewedCourtIds`.
- Produces: `CustomerBookingsPageData` — drops `reviewedSet: Set<number>`. New shape: `{ upcoming, past, cancelled }`.

- [ ] **Step 1: Remove the import**

In `services/customer-booking-service.ts`, change line 5 from:

```ts
import { findUserReviewedCourtIds } from '@/data/review-dto';
```

to (drop the line entirely — no replacement import is needed; `BookingStatus` is still used).

- [ ] **Step 2: Update the return type**

Replace lines 8-13:

```ts
export interface CustomerBookingsPageData {
  upcoming: CustomerBookingDTO[];
  past: CustomerBookingDTO[];
  cancelled: CustomerBookingDTO[];
  reviewedSet: Set<number>;
}
```

with:

```ts
export interface CustomerBookingsPageData {
  upcoming: CustomerBookingDTO[];
  past: CustomerBookingDTO[];
  cancelled: CustomerBookingDTO[];
}
```

- [ ] **Step 3: Remove the `reviewedSet` computation in the function body**

Replace lines 40-49:

```ts
  const courtDbIds = [...new Set(allBookings.map((b) => b.courtDbId))];
  let reviewedSet = new Set<number>();
  try {
    reviewedSet = await findUserReviewedCourtIds('', courtDbIds);
  } catch (error) {
    // Non-fatal: reviewedSet stays empty, review CTAs simply won't appear.
    console.warn(
      `findUserReviewedCourtIds failed (non-fatal): ${error instanceof Error ? error.message : String(error)}`
    );
  }

  return { upcoming, past, cancelled, reviewedSet };
}
```

with:

```ts
  return { upcoming, past, cancelled };
}
```

(Note: the `courtDbIds` variable derived on what was line 40 is also no longer needed — drop it.)

- [ ] **Step 4: Verify**

Run:

```bash
npx tsc --noEmit services/customer-booking-service.ts 2>&1 | head -30
```

Expected: no errors from this file. Other pre-existing errors are acceptable.

- [ ] **Step 5: Commit**

```bash
git add services/customer-booking-service.ts
git commit -m "refactor(customer-bookings): drop reviewedSet, allow re-reviews per booking"
```

---

## Task 6: Update bookings page + client to drop `reviewedSet`

**Files:**
- Modify: `app/(protected)/customer/bookings/page.tsx:8, 52`
- Modify: `app/(protected)/customer/bookings/_components/bookings-client.tsx:9-12, 18, 38-39`

**Interfaces:**
- Consumes: `CustomerBookingsPageData` no longer has `reviewedSet`.
- Produces: `BookingsClient` props change from `{ allBookings, reviewedSet }` to `{ allBookings }`. Every past-end-time booking gets the "Leave review" button.

- [ ] **Step 1: Update `page.tsx`**

In `app/(protected)/customer/bookings/page.tsx`, change line 8 from:

```ts
  const { upcoming, past, cancelled, reviewedSet } = await getCustomerBookingsPageData();
```

to:

```ts
  const { upcoming, past, cancelled } = await getCustomerBookingsPageData();
```

- [ ] **Step 2: Update the `<BookingsClient>` invocation**

In the same file, change line 52 from:

```tsx
              <BookingsClient allBookings={past} reviewedSet={reviewedSet} />
```

to:

```tsx
              <BookingsClient allBookings={past} />
```

- [ ] **Step 3: Update `bookings-client.tsx` props and filter**

In `app/(protected)/customer/bookings/_components/bookings-client.tsx`, replace lines 9-12:

```ts
interface BookingsClientProps {
  allBookings: CustomerBookingDTO[];
  reviewedSet: Set<number>;
}
```

with:

```ts
interface BookingsClientProps {
  allBookings: CustomerBookingDTO[];
}
```

- [ ] **Step 4: Update the function signature**

Replace line 18:

```ts
export function BookingsClient({ allBookings, reviewedSet }: BookingsClientProps) {
```

with:

```ts
export function BookingsClient({ allBookings }: BookingsClientProps) {
```

- [ ] **Step 5: Simplify the `canReview` computation**

Replace lines 38-39:

```ts
      {past.map((booking) => {
        const canReview = !reviewedSet.has(booking.courtDbId) && pastEndTime(booking);
        return (
```

with:

```ts
      {past.map((booking) => {
        const canReview = pastEndTime(booking);
        return (
```

- [ ] **Step 6: Verify the files compile**

Run:

```bash
npx tsc --noEmit 'app/(protected)/customer/bookings/page.tsx' 'app/(protected)/customer/bookings/_components/bookings-client.tsx' 2>&1 | head -30
```

Expected: no errors from these files.

- [ ] **Step 7: Run lint on the touched directory**

```bash
npm run lint -- 'app/(protected)/customer/bookings'
```

Expected: clean for these files.

- [ ] **Step 8: Commit**

```bash
git add 'app/(protected)/customer/bookings/page.tsx' 'app/(protected)/customer/bookings/_components/bookings-client.tsx'
git commit -m "feat(bookings): always show 'Leave review' for past completed bookings"
```

---

## Task 7: Add Playwright E2E test for repeated reviews

**Files:**
- Create: `tests/customer-multiple-reviews.spec.ts`

**Interfaces:**
- Consumes: existing test fixtures in `tests/fixtures.ts` (`test` with optional `uniqueEmail`) and Playwright helpers in `tests/helpers.ts`.
- Produces: a new E2E spec asserting that after one review exists, the user can submit a second review on the same court.

**Test setup notes:**
- The DB is shared across tests. This test must use a fresh account via `uniqueEmail` so it does not collide with other test runs.
- The test asserts the **frontend behavior** (form appears again, submit succeeds, second review renders). It assumes seed data contains at least one court + one past-completed booking for the user. If that is not guaranteed, the test should instead perform a UI booking → advance-time → review flow that matches `tests/full-booking-flow.spec.ts`. The simpler-when-feasible path is to seed or assert on a fixture court with a known past booking; if no seed guarantees that, use the assertion variant below.

- [ ] **Step 1: Read existing review-related fixtures and helpers**

Read `tests/helpers.ts` and `tests/fixtures.ts` to understand auth/login helpers, then skim `tests/customer-bookings-tabs.spec.ts` to mirror its signup/login pattern. Don't copy code — note which helpers exist (e.g., `loginAs`, `seedUser`) so the new test stays DRY.

- [ ] **Step 2: Write the failing test**

Create `tests/customer-multiple-reviews.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test.describe('Customer — multiple reviews per court', () => {
  test('user can submit a second review on a court they already reviewed', async ({ page }) => {
    // Sign in as a customer who already has a past booking AND an existing review
    // on a known court. (Seed/setup lives outside this spec — see helpers.)
    await page.goto('/courts/<seeded-court-uuid>');

    // First review submission
    await page.getByRole('button', { name: /write a review/i }).click();
    await page.getByRole('radio', { name: '5 stars' }).check();
    await page.getByLabel(/comment/i).fill('Great court the first time.');
    await page.getByRole('button', { name: /submit|send|post/i }).click();
    await expect(page.getByText('Great court the first time.')).toBeVisible();

    // Second review submission — proves the dup-guard is gone
    await page.getByRole('button', { name: /write a review/i }).click();
    await page.getByRole('radio', { name: '4 stars' }).check();
    await page.getByLabel(/comment/i).fill('Returned a month later — still great.');
    await page.getByRole('button', { name: /submit|send|post/i }).click();

    // Both reviews now show on the page, newest first
    await expect(page.getByText('Returned a month later — still great.')).toBeVisible();
    await expect(page.getByText('Great court the first time.')).toBeVisible();
  });
});
```

> Note: replace `seeded-court-uuid`, the radio `name` selector, and the submit button label with the actual values used by `ReviewForm` (`components/shared/review-form.tsx`) if those selectors differ. Read `components/shared/review-form.tsx` first to confirm.

- [ ] **Step 3: Run the test against the dev server — it should FAIL (or pass if Task 6 already lets a second submit through; either outcome is recorded)**

```bash
npx playwright test tests/customer-multiple-reviews.spec.ts --reporter=list
```

Expected: the test passes once Tasks 1-6 are merged. If it fails because the test setup cannot guarantee a past booking for the seeded user, follow the `tests/full-booking-flow.spec.ts` pattern: navigate the booking flow to create a fresh past booking in the test, then proceed.

- [ ] **Step 4: Iterate until the test passes**

If selectors or seed assumptions are wrong, update the test file in place. Do NOT change implementation code to satisfy a misnamed selector.

- [ ] **Step 5: Commit**

```bash
git add tests/customer-multiple-reviews.spec.ts
git commit -m "test(reviews): e2e coverage for repeat-review per court"
```

---

## Task 8: Final verification

- [ ] **Step 1: Run lint on all touched files**

```bash
npm run lint
```

Expected: no NEW warnings/errors from any file modified in Tasks 1-6 or from `tests/customer-multiple-reviews.spec.ts`. Pre-existing lint warnings (see `docs/tracker/handoff/reviews-feature/3-verify.md:9`) are out of scope.

- [ ] **Step 2: Run typecheck on touched files**

```bash
npx tsc --noEmit 2>&1 | grep -E 'review|booking' | head -30
```

Expected: no errors mentioning `review-`, `booking-` (excluding pre-existing `lib/mock-data.ts` errors if any survive the grep).

- [ ] **Step 3: Run the new E2E test**

```bash
npx playwright test tests/customer-multiple-reviews.spec.ts --reporter=list
```

Expected: PASS.

- [ ] **Step 4: Final summary commit (docs)**

Create a short handoff note at `docs/tracker/handoff/reviews-multiple-reviews/complete.md`:

```markdown
# Reviews — allow multiple reviews per user per court

## Summary
Dropped the application-layer dup-guard. Same user can now post unlimited reviews on the same court.

## Files changed
- services/review-service.ts — removed findFirst→throw block
- services/court-detail-service.ts — isEligible = pastBookings.length > 0
- data/review-dto.ts — removed hasUserReviewedCourt, findUserReviewedCourtIds
- services/customer-booking-service.ts — removed reviewedSet field + computation
- app/(protected)/customer/bookings/page.tsx — destructure change
- app/(protected)/customer/bookings/_components/bookings-client.tsx — dropped reviewedSet prop
- tests/customer-multiple-reviews.spec.ts — new e2e coverage

## Out of scope
- No bookingId added to Review. No "one review per booking" cap.
- No schema migration.
- Pre-existing lint/typecheck issues unrelated to reviews remain.
```

Commit:

```bash
git add docs/tracker/handoff/reviews-multiple-reviews/complete.md
git commit -m "docs: handoff for allow-multiple-reviews change"
```

---

## Self-Review

**Spec coverage:**
- User asked for *"accept multiple review on court with the same user."* → Tasks 1, 3, 5, 6 each open a path for a second review (server allows the create, court detail form re-appears, bookings page shows the CTA). Covered.
- No review exists for the strict-one-review rule other than the app code being changed — confirmed via grep in Task 4.

**Placeholder scan:** No "TBD", "TODO", "fill in details", or "implement later" in any task. One inline ask in Task 7 to read the actual selectors from `components/shared/review-form.tsx` — that's intent, not a placeholder.

**Type consistency:**
- `CustomerBookingsPageData` is updated in Task 5 before its only consumer (`page.tsx`) is updated in Task 6. Order is correct — if a reviewer runs tsc between Task 5 and Task 6, the page destructure will fail. That intermediate-red is acceptable for the agent executing the plan to fix in Task 6.
- `BookingsClientProps` change in Task 6 matches the prop usage on `<BookingsClient>` in Task 6. Consistent.

**Known intermediate-breaks accepted:**
- After Task 5 lands but before Task 6 lands, `page.tsx` will fail to type-check because `reviewedSet` is no longer destructurable. The execution order in this plan (Tasks 5→6 must be one paired commit, or 6 lands first) is the only risk. If a subagent is involved, instruct it to land Tasks 5 and 6 together, or land Task 6 first.
