# Reviews Feature — Verify Handoff

## DB Checks
- auth_permission rows (reviews.*): **FAIL** — 0 rows found (permissions not yet seeded)
- customer role permissions: **FAIL** — 0 rows found (permissions not yet seeded)
- review table columns: **PASS** — 7 columns: id, uuid, courtId, userId, rating, comment, createdAt

## Build/Lint/Typecheck
- npm run lint: **WARN** — 11 errors/warnings found in pre-existing files (profile-actions.ts, availability-client.tsx, bookings-search.tsx, pages-search.tsx, rbac-tab-search.tsx). No errors in any reviews files.
- npx tsc --noEmit: **FAIL** — 8 errors in `lib/mock-data.ts` (pre-existing, not reviews-related: missing Court type fields uuid/venueDbId/sportTypeDbId/sportTypeName)
- npm run build: **FAIL** — Build fails on pre-existing `lib/mock-data.ts` TypeScript errors (same as tsc). The reviews feature code itself compiles successfully.

## Next.js Diagnostics
- Dev server on port 3005: **FOUND**
- Compile/runtime errors: **NONE** — No browser sessions connected to capture runtime errors, but the server is running without reported errors.

## File Existence
- lib/schemas/review-schema.ts: **EXISTS**
- services/review-service.ts: **EXISTS**
- actions/review-actions.ts: **EXISTS**
- components/shared/review-form.tsx: **EXISTS**
- components/shared/review-dialog.tsx: **EXISTS**
- components/shared/review-banner.tsx: **EXISTS**
- app/(public)/courts/[id]/_components/review-section.tsx: **EXISTS**
- app/(protected)/customer/bookings/_components/bookings-client.tsx: **EXISTS**

## Code Review (spot-check)
- review-schema.ts: **PASS** — `reviewFormSchema` (courtDbId + rating 1-5 + comment optional max 1000), `reviewCreateSchema`, and `ReviewFormState` discriminated union (SUCCESS/VALIDATION/UNAUTHORIZED/FORBIDDEN/UNEXPECTED) all present and match the handoff spec.
- review-service.ts: **PASS** — `'server-only'` imported, `REVIEW_KEYS` with view/create keys, `createReviewForUser` uses `requirePermission(REVIEW_KEYS.create)`, `prisma.$transaction` with dup guard (findFirst), review create, aggregate for avg+count, and court.update rating+reviewCount. Returns `{ reviewId: uuid }`.
- review-actions.ts: **PASS** — `'use server'` at top, `reviewCreateSchema.safeParse` for validation, try/catch with `UnauthorizedError`/`ForbiddenError` handling, `revalidatePath` for both `/courts/${courtDbId}` and `/customer/bookings`, returns proper `ReviewFormState` discriminated union via `ActionResult` constants.
- data/review-dto.ts: **PASS** — All 4 required functions present: `hasUserReviewedCourt(courtDbId, userId)` uses findFirst, `createReviewRecord` returns `{ reviewId: string }` via prisma create, `findUserPastBookingsForCourt` filters by CONFIRMED/COMPLETED status and date+endTime < now, `findUserReviewedCourtIds` returns `Set<number>`.

## Seeding Required
- [ ] `npx prisma db seed` (or the permissions seed command) must be run to insert `reviews.view`, `reviews.create`, `reviews.*` into `auth_permission` and grant `reviews.create`/`reviews.view` to the `customer` role.

## What Passed
- All 8 required files exist.
- review-schema.ts, review-service.ts, review-actions.ts, and review-dto.ts all pass spot-check against the handoff spec.
- The `review` table exists with the expected columns.
- DB connection is healthy.
- No new lint errors introduced by the reviews feature.
- Next.js dev server on port 3005 is running without reported errors.

## What Failed / Remains
- **reviews.* permissions not in DB** — The `auth_permission` table has 0 rows matching `reviews.%`. This is expected (seed not yet run) but blocks the "Leave review" button from appearing. The `npx prisma db seed` command must be run before testing.
- **tsc and build failures** — Pre-existing errors in `lib/mock-data.ts` (missing Court type fields: uuid, venueDbId, sportTypeDbId, sportTypeName). Not related to the reviews feature. These must be fixed separately before a clean build.
- **Lint errors** — Pre-existing errors in profile-actions.ts, availability-client.tsx, bookings-search.tsx, pages-search.tsx, rbac-tab-search.tsx (setState-in-effect and prefer-const issues). Not related to reviews.

## known-errors: 0
- No non-obvious fixes were applied; all issues found are either pre-existing or require seeding.
