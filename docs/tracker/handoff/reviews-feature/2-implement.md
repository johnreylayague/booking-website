# Reviews Feature — Implement Handoff

## Created (6 files)

- `lib/schemas/review-schema.ts` — Zod schemas: `reviewFormSchema` ({ courtDbId, rating 1-5, comment optional max 1000 }), `reviewCreateSchema`, `ReviewFormState` discriminated union (SUCCESS/VALIDATION/UNAUTHORIZED/FORBIDDEN/UNEXPECTED). Mirrors `booking-schema.ts`.

- `services/review-service.ts` — `'server-only'`. `REVIEW_KEYS = { view: 'reviews.view', create: 'reviews.create' }`. `createReviewForUser({ courtDbId, rating, comment? })` — `requirePermission(REVIEW_KEYS.create)` → `prisma.$transaction`: dup guard (findFirst) → `review.create` → `review.aggregate` for avg+count → `court.update` rating+reviewCount. Returns `{ reviewId: uuid }`.

- `actions/review-actions.ts` — `'use server'`. `submitReview(data)` — `reviewCreateSchema.safeParse` → VALIDATION branch → try/catch `createReviewForUser` → `revalidatePath('/courts/${courtDbId}')` + `'/customer/bookings'` → return SUCCESS/UNAUTHORIZED/FORBIDDEN/UNEXPECTED. Mirrors `booking-actions.ts`.

- `components/shared/review-form.tsx` — `'use client'`. Props: `{ courtDbId, courtName, onSubmitted }`. `useForm` + `zodResolver(reviewFormSchema)`. `authClient.useSession()` — if no session, renders styled link button to `/auth/customer?tab=login`. Star rating: 5 `<button type="button">` with `Star` from lucide-react, controlled via `setValue('rating', n)`. `<Textarea maxLength={1000}>` with character counter. Hidden courtDbId field. On submit: `submitReview()` → toast on error, `onSubmitted()` on success.

- `components/shared/review-dialog.tsx` — `'use client'`. Props: `{ open, onOpenChange, courtDbId, courtName, onSubmitted? }`. Wraps `ReviewForm` in `Dialog` from `components/ui/dialog.tsx`. Header: "Write a review for {courtName}". Passes through `onSubmitted` (defaults to closing dialog).

- `components/shared/review-banner.tsx` — `'use client'`. Props: `{ courtName, open, onOpenChange }`. Bordered card div with "How was your visit?" heading + `<Button onClick={() => onOpenChange(true)}>Write a review</Button>`.

## Modified (7 files)

- `lib/auth/permissions-seed.ts` — Added `{ resource: 'reviews', action: 'view', key: 'reviews.view' }`, `{ resource: 'reviews', action: 'create', key: 'reviews.create' }`, `{ resource: 'reviews', action: '*', key: 'reviews.*' }` to `PERMISSION_DEFINITIONS`. Added `REVIEWS_VIEW`, `REVIEWS_CREATE`, `REVIEWS_ALL` to `PERMISSIONS` constant. Added `'reviews.create'` and `'reviews.view'` to `ROLE_PERMISSION_KEYS.customer`.

- `data/review-dto.ts` — Added `hasUserReviewedCourt(courtDbId, userId)` (findFirst), `createReviewRecord({ courtId, userId, rating, comment })` (prisma create returning uuid), `findUserPastBookingsForCourt(courtDbId, userId, now)` (findMany where status CONFIRMED/COMPLETED and date+endTime < now), `findUserReviewedCourtIds(userId, courtDbIds[])` (findMany returning Set<number>).

- `data/dto-types.ts` — Added `CreateReviewInput`, `CreateReviewRecordInput`, `CourtEligibilityDTO`, `BookedCourtEligibilityDTO` after `ReviewDTO`. Added `courtDbId: number` field to `CustomerBookingDTO` interface.

- `data/booking-dto.ts` — In both `findCustomerBookings` and `findCustomerBookingsByStatus`, changed court select from `{ uuid, name, location }` to `{ id, uuid, name, location }` and added `courtDbId: b.court.id` to the returned object.

- `app/(public)/courts/[id]/page.tsx` — Added `getSessionUserDTO`, `hasUserReviewedCourt`, `findUserPastBookingsForCourt` imports. Added eligibility check after `getCourtDTO`: if user && !alreadyReviewed && pastBookings.length > 0 → `isEligible = true`. Above the reviews section, renders `<ReviewSection>` only when `user && isEligible`. Created `app/(public)/courts/[id]/_components/review-section.tsx` thin client wrapper (useState + useRouter + ReviewBanner + ReviewDialog with router.refresh() onSubmitted).

- `app/(protected)/customer/bookings/_components/booking-card.tsx` — Added optional `canReview?: boolean` and `onReviewClick?: (courtDbId: number, courtName: string) => void` props. When `canReview` is true, renders `<Button variant="outline" size="sm">Leave review</Button>` alongside the total price. Imports `Button` from `components/ui/button`.

- `app/(protected)/customer/bookings/page.tsx` — Added `getSessionUserDTO` and `findUserReviewedCourtIds` imports. After `getCustomerBookings()`, calls `findUserReviewedCourtIds(user.id, courtDbIds)` to get reviewed Set. Past tab now renders `<BookingsClient allBookings={past} reviewedSet={reviewedSet} />` instead of inline `BookingCard` map. Created `app/(protected)/customer/bookings/_components/bookings-client.tsx` thin client wrapper (useState for dialog open + courtContext; `pastEndTime` helper; computes `canReview` per card; mounts shared `<ReviewDialog>`).

## Key decisions made

- **`courtDbId` on `CustomerBookingDTO`** — added as a new required field rather than computed at render time, since the service already fetches court and we just needed to include `id` in the select. This avoids duplicating the join logic inline in the page.
- **`pastEndTime` helper in `BookingsClient`** — defined inline since it's a one-liner date comparison used only in that component.
- **`onSubmitted` default in `ReviewDialog`** — when parent doesn't pass `onSubmitted`, defaults to closing the dialog (preserving existing behavior for court detail page).
- **Thin client wrappers** — both `ReviewSection` and `BookingsClient` are minimal `'use client'` components that own only the dialog/open state, keeping the page itself as a Server Component.

## Notes for verify phase

- Permissions seed must be re-run to insert `reviews.view`, `reviews.create`, `reviews.*` into `auth_permission` table and grant `reviews.create`/`reviews.view` to the `customer` role.
- `booking.endTime` is MySQL `TIME` type (HH:MM:SS). `findUserPastBookingsForCourt` combines `date + endTime` in JS: `new Date(\`${b.date.toISOString().split('T')[0]}T${b.endTime.toString()}\`)`. This works because Prisma returns `Date` objects for MySQL TIME columns.
- The `reviews.create` permission key must be seeded before the "Leave review" button appears on the bookings page.
- `review-form.tsx` uses a plain `<a>` tag styled as a button for the login link (base-ui `Button` has no `asChild`).
- The `ReviewSection` on the court detail page passes `router.refresh()` on submit so the new review appears immediately in the list (the server re-fetches `getReviewsDTO`).
