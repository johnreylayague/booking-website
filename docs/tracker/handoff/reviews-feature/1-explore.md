# Reviews Feature — Explore Handoff

## DB Schema (confirmed from MySQL MCP)

**review** — `id` int PK, `uuid` varchar(191) UNI, `courtId` int FK, `userId` varchar(191), `rating` decimal, `comment` text, `createdAt` datetime
**booking** — `id` varchar(191) PK, `referenceNumber`, `idempotencyKey`, `userId` FK, `courtId` FK, `date` date, `startTime` time, `endTime` time, `duration` int, `subtotal`, `convenienceFee`, `total`, `status` enum(CONFIRMED/COMPLETED/CANCELLED/REFUNDED), `paymentMethod` enum(GCASH/MAYA/CARD), `createdAt`
**court** — `id` int PK, `uuid`, `venueId` FK, `name`, `sportTypeId`, `description`, `images`, `pricePerHour`, `amenities`, `rules`, `rating` decimal, `reviewCount` int, `location`, `coordinates`, `createdAt`, `updatedAt`
**user** — `id` varchar(191) PK, `name` text, `email` varchar(191), `emailVerified`, `image`, `createdAt`, `updatedAt`

**Eligibility key:** `booking.endTime` is TIME type only (HH:MM:SS). Past check: `booking.date + booking.endTime < now`.

## Existing Review Code (read path built, write path missing)

| File | What exists |
|---|---|
| `data/review-dto.ts:4` | `getReviewsDTO(courtDbId)` — fetches reviews with user, returns `ReviewDTO[]` |
| `data/dto-types.ts:32-40` | `ReviewDTO` interface: `id, courtId, userId, userName, rating, comment, createdAt` |
| `lib/types.ts:80-88` | `Review` interface (client-safe) |
| `components/shared/review-card.tsx` | `ReviewCard` — renders star icon (lucide), userName, rating, date, comment |
| `app/(public)/courts/[id]/page.tsx:37` | Calls `getReviewsDTO(court.courtDbId)` at line 37, renders review list at line 163 |

**No write path exists** — no `createReviewRecord`, no `review-actions.ts`, no `review-service.ts`.

## Booking Pattern to Mirror

| File | Pattern to copy |
|---|---|
| `data/booking-dto.ts` | Pure data access — `find*`, `create*` returning typed DTOs. `server-only` import. |
| `services/booking-service.ts` | Auth + orchestration — `requirePermission()`, handles business logic |
| `actions/booking-actions.ts` | `'use server'` — Zod safeParse → service → `ActionResult` discriminated union → `revalidatePath` |
| `lib/schemas/booking-schema.ts` | Zod schemas, `XFormState` discriminated union |
| `lib/utils/action-result.ts` | `ActionResult`: SUCCESS, VALIDATION, UNAUTHORIZED, FORBIDDEN, UNEXPECTED |

## Auth / Permission Helpers

- `services/permission-service.ts:15` — `requirePermission(key)` throws `UnauthorizedError`/`ForbiddenError`. Returns `SessionUserDTO`.
- `data/auth.ts:25` — `getSessionUserDTO()` returns `{id, email, name}` or null.
- `lib/auth/permissions-seed.ts` — `PERMISSIONS` constants. Customer role has `bookings.create`, `bookings.view`, `customers.access`.

**`reviews.create` / `reviews.view` do NOT exist** — must add to `permissions-seed.ts`.

## Files to Modify

1. `lib/auth/permissions-seed.ts` — add `reviews.view`, `reviews.create`, `reviews.*` permissions + grant to customer role
2. `data/review-dto.ts` — add `createReviewRecord()`, `hasUserReviewedCourt()`, `findUserPastBookingsForCourt()`, `findUserReviewedCourtIds()`
3. `data/dto-types.ts` — add `CreateReviewInput`, `CreateReviewRecordInput`, `CourtEligibilityDTO`, extend `CustomerBookingDTO` with `courtDbId`
4. `data/booking-dto.ts` — in `findCustomerBookings` / `findCustomerBookingsByStatus`, select `court: { select: { id: true } }` to expose `courtDbId`
5. `app/(public)/courts/[id]/page.tsx` — resolve session, check eligibility, render `<ReviewBanner>` + `<ReviewDialog>` above review list
6. `app/(protected)/customer/bookings/_components/booking-card.tsx` — add `canReview: boolean` prop + "Leave review" `<Button>`
7. `app/(protected)/customer/bookings/page.tsx` — resolve session, batch-fetch reviewed court IDs, annotate `canReview` per card, mount shared `<ReviewDialog>`

## Files to Create

1. `lib/schemas/review-schema.ts` — `reviewFormSchema`, `reviewCreateSchema`, `ReviewFormState`
2. `services/review-service.ts` — `createReviewForUser()` with `requirePermission('reviews.create')` + `prisma.$transaction` (insert review + recompute court aggregate)
3. `actions/review-actions.ts` — `'use server'` `submitReview(data)` with Zod validation + `ActionResult`
4. `components/shared/review-form.tsx` — `'use client'` form with star rating + textarea, uses `submitReview` action
5. `components/shared/review-dialog.tsx` — wraps `ReviewForm` in `<Dialog>`, owns modal state
6. `components/shared/review-banner.tsx` — "How was your visit?" banner with "Write a review" button

## End-to-End Flow

```
GET /courts/[id]
  → CourtDetailPage (server): getCourtDTO(id), getReviewsDTO(court.courtDbId), getSessionUserDTO()
  → if (user && !hasUserReviewed && pastBookings.length > 0)
       render <ReviewBanner> + <ReviewDialog> (client island)
  → Click "Write a review"
       → <ReviewDialog open=true>
            → <ReviewForm onSubmit>
                 → submitReview({ courtDbId, rating, comment })
                      → reviewCreateSchema.safeParse
                      → createReviewForUser()
                           → requirePermission('reviews.create')
                           → prisma.$transaction: findFirst dup guard → review.create → review.aggregate → court.update
                      → revalidatePath('/courts/[id]') + '/customer/bookings'
                      → ActionResult.SUCCESS { reviewId }
                 → toast.success + router.refresh()
            → banner disappears, new review at top of list

GET /customer/bookings (Past tab)
  → BookingsPage (server): getCustomerBookings(), getSessionUserDTO()
  → findUserReviewedCourtIds(user.id, courtDbIds[])
  → past = pastBookings.filter(b => !reviewedSet.has(b.courtDbId) && pastEndTime(b))
  → render <BookingCard canReview=true> + shared <ReviewDialog>
  → Click "Leave review" → setOpen(true) + setCourtContext(courtDbId, courtName)
       → same submitReview path
```

## Assumptions (explicit)

- Eligibility: logged-in user + `booking.status ∈ {CONFIRMED, COMPLETED}` + `date+endTime < now` + no existing `review` row for `(courtId, userId)`
- Rating: integer 1–5
- One review per user per court (business rule; not DB-enforced — service-layer guard only for MVP)
- `customer` role gets `reviews.create` + `reviews.view`
- Court `rating` / `reviewCount` recomputed in same transaction as review insert
- `booking.endTime` is TIME only — past check needs `date + endTime` combined

## Unverified (flagged)

- Whether `booking.status = COMPLETED` is set automatically or manually — if manual, a CONFIRMED booking with endTime in past is still eligible (matches task spec)
- Whether a unique constraint exists on `(courtId, userId)` in `review` table — not in schema; service-layer guard only
- `lib/dto/booking.ts` — irrelevant for reviews (contains Admin/BlockedTime/OperatingHours DTOs only)
- `app/(protected)/layout.tsx` uses `requirePageAccess('/customer/bookings')` — customer role has `pages.customer.bookings` in seed
- UI components: `dialog`, `button`, `textarea`, `card`, `label` confirmed in `components/ui/`; `StarIcon` from `lucide-react` confirmed in `review-card.tsx`
