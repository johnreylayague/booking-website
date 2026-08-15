# Reviews — allow multiple reviews per user per court

## Summary

Dropped the application-layer dup-guard. Same user can now post unlimited
reviews on the same court.

## Files changed

- services/review-service.ts — removed `findFirst → throw` dup-guard block
- data/review-dto.ts — `findUserPastBookingsForCourt` filter tightened to
  `BookingStatus.COMPLETED` only; removed `hasUserReviewedCourt` and
  `findUserReviewedCourtIds` exports
- services/court-detail-service.ts — `isEligible = pastBookings.length > 0`
  (no dup-check); dropped `hasUserReviewedCourt` import
- services/customer-booking-service.ts — dropped `reviewedSet` field and
  its `findUserReviewedCourtIds` call
- services/customer-dashboard-service.ts — dropped `reviewedSet`
  computation + `pendingReviewCourts` filter so dashboard reflects any
  past COMPLETED booking (Task 4 scope expansion per ruling)
- app/(protected)/customer/bookings/page.tsx — `reviewedSet` removed from
  destructure and `<BookingsClient>` props
- app/(protected)/customer/bookings/_components/bookings-client.tsx —
  `reviewedSet` prop dropped; `canReview = pastEndTime(booking)`
- tests/customer-multiple-reviews.spec.ts — new Playwright E2E coverage
  for the second-review UX guarantee

## Verification (Task 8 results)

- **lint:** `npm run lint` — 83 problems (23 errors, 60 warnings) repo-wide,
  **all pre-existing** (profile-actions.ts, availability-client.tsx,
  bookings-search.tsx, pages-search.tsx, rbac-tab-search.tsx, plus
  unrelated test files and scripts). **Zero new warnings/errors in any
  file modified by this plan.**
- **typecheck:** `npx tsc --noEmit` — exit 0, no errors anywhere in the
  repo. (3-verify.md noted 8 pre-existing `lib/mock-data.ts` errors;
  those have since been resolved on this branch.)
- **E2E:** `E2E_BASE_URL=http://localhost:3000 npx playwright test
  tests/customer-multiple-reviews.spec.ts --reporter=list` — **PASS**
  in ~8 s. The dev server in this worktree runs on port 3000; the
  test's selectors target the live `ReviewForm` / `ReviewDialog` /
  `ReviewBanner` / `ReviewCard` implementations.

## Out of scope

- No `bookingId` added to `Review`. No "one review per booking" cap.
- No schema migration — `Review` stays without `@@unique([courtId, userId])`.
- No admin-side review moderation; no permission changes.
- Pre-existing lint / typecheck issues unrelated to reviews remain
  (where applicable).

## Concerns noted (out of plan scope)

- `tests/helpers.ts` `customerSignup` / `customerLogin` target `/auth`,
  which 404s (live route is `/auth/customer`). Other test files that
  depend on these helpers (e.g. `tests/customer-bookings-tabs.spec.ts`)
  fail in this worktree for that reason — unrelated to this plan and
  not fixed here. Task 7's spec works around the breakage with inline
  signup/login helpers targeting `/auth/customer`.
