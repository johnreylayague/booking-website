# Review Button Fix — Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hide the "Leave review" button on each completed booking after the customer has already submitted a review for that specific booking.

**Architecture:** Three-part fix:

1. Add `bookingId` column to `Review` table — links each review to the specific `Booking` it belongs to, enabling per-booking review tracking.
2. Add `hasReviewed: boolean` to `CustomerBookingDTO` — populated by checking if a review exists for each `bookingId`.
3. Update `canReview` guard to `pastEndTime(booking) && !booking.hasReviewed`.

**Review → Booking relationship:** Each review belongs to one booking. A booking can only have one review (one-to-one via `bookingId`). The button on Booking #3 only disappears after Booking #3 specifically is reviewed — reviewing Booking #1 does not affect Booking #3.

**Tech Stack:** Next.js (App Router), Prisma ORM, MySQL/MariaDB

---

## Schema: Add `bookingId` to `Review`

**⚠️ Run migration before any code changes.**

```bash
npx prisma migrate dev --name add_bookingId_to_review
```

**`prisma/schema.prisma` changes:**

```diff
 model Review {
   id        Int      @id @default(autoincrement())
   uuid      String   @unique @default(uuid())
   courtId   Int
+  bookingId String?  @unique
   rating    Decimal  @db.Decimal(2, 1)
   comment   String   @db.Text
   createdAt DateTime @default(now())
   court     Court    @relation(fields: [courtId], references: [id], onDelete: Cascade)
+  booking   Booking? @relation(fields: [bookingId], references: [id], onDelete: Cascade)

   @@index([courtId])
+  @@index([bookingId])
   @@map("review")
 }
```

> `bookingId` is nullable + unique — seed reviews have no booking (legacy), and each booking can only have one review.

---

## File Map

| File                                                                | Responsibility                                        |
| ------------------------------------------------------------------- | ----------------------------------------------------- |
| `prisma/schema.prisma`                                              | Add `bookingId` column                                |
| `data/review-dto.ts`                                                | Add `bookingId` to review creation/input, update DTOs |
| `services/review-service.ts`                                        | Pass `bookingId` when creating review                 |
| `data/booking-dto.ts`                                               | `hasReviewed` keyed on `bookingId`, update functions  |
| `prisma/court-seed.ts`                                              | Seed reviews stay without `bookingId` (legacy)        |
| `app/(protected)/customer/bookings/_components/bookings-client.tsx` | `canReview` guard                                     |

---

## Task 1: Prisma schema migration

**Files:**

- Modify: `prisma/schema.prisma:106-120`

- [ ] **Step 1: Edit `prisma/schema.prisma`**

```diff
 model Review {
   id        Int      @id @default(autoincrement())
   uuid      String   @unique @default(uuid())
   courtId   Int
+  bookingId String?  @unique
   rating    Decimal  @db.Decimal(2, 1)
   comment   String   @db.Text
   createdAt DateTime @default(now())
   court     Court    @relation(fields: [courtId], references: [id], onDelete: Cascade)
+  booking   Booking? @relation(fields: [bookingId], references: [id], onDelete: Cascade)

   @@index([courtId])
+  @@index([bookingId])
   @@map("review")
 }
```

- [ ] **Step 2: Run Prisma migrate**

Run: `npx prisma migrate dev --name add_bookingId_to_review`
Expected: Migration file created, database updated

---

## Task 2: Update `data/review-dto.ts`

**Files:**

- Modify: `data/review-dto.ts`

**Interfaces:**

- Consumes: `CreateReviewRecordInput { courtId, bookingId, rating, comment }`
- Produces: `ReviewDTO { uuid, bookingId, userName, rating, comment, createdAt }`

- [ ] **Step 1: Update `ReviewDTO` — add `bookingId` field**

```diff
 export interface ReviewDTO {
   uuid: string;
+  bookingId: string | null;
   userName: string;
   rating: number;
   comment: string | null;
   createdAt: string;
 }
```

- [ ] **Step 2: Update `getReviewsDTO` — include `profile` for userName, select `bookingId`**

```diff
 export async function getReviewsDTO(courtId: number) {
   const reviews = await prisma.review.findMany({
     where: { courtId },
-    include: { user: true },
+    include: { profile: { include: { user: true } } },
     orderBy: { createdAt: 'desc' },
   });

   return reviews.map((r) => ({
     uuid: r.uuid,
+    bookingId: r.bookingId,
-    userId: r.userId,
-    userName: r.user.name,
+    userName: r.profile?.user?.name ?? 'Unknown',
     rating: Number(r.rating),
     comment: r.comment,
     createdAt: r.createdAt.toISOString(),
   }));
 }
```

- [ ] **Step 3: Update `CreateReviewRecordInput` — add `bookingId`**

```diff
 export interface CreateReviewRecordInput {
   courtId: number;
+  bookingId: string;
   rating: number;
   comment: string;
 }
```

- [ ] **Step 4: Update `createReviewRecord` — include `bookingId` in create**

```diff
 export async function createReviewRecord(data: {
   courtId: number;
+  bookingId: string;
   rating: number;
   comment: string;
 }): Promise<{ reviewId: string }> {
   const review = await prisma.review.create({
     data: {
       courtId: data.courtId,
+      bookingId: data.bookingId,
       rating: data.rating,
       comment: data.comment,
     },
   });
   return { reviewId: review.uuid };
 }
```

- [ ] **Step 5: Update `createReviewWithCourtUpdate` — add `bookingId`**

```diff
 export async function createReviewWithCourtUpdate(data: {
   courtId: number;
+  bookingId: string;
   rating: number;
   comment: string;
 }): Promise<{ reviewId: string }> {
   return prisma.$transaction(async (tx) => {
     const review = await tx.review.create({
       data: {
         courtId: data.courtId,
+        bookingId: data.bookingId,
         rating: data.rating,
         comment: data.comment,
       },
     });
     // ... court aggregate update unchanged ...
   });
 }
```

- [ ] **Step 6: Update `findUserPastBookingsForCourt` — filter out already-reviewed bookings**

This function returns past bookings for a court that can still be reviewed. Since reviews are now per-booking, exclude bookings that already have a review:

```diff
 export async function findUserPastBookingsForCourt(
   courtId: number,
   userId: string
 ): Promise<{ id: string; date: string; endTime: string }[]> {
   const now = new TZDate(new Date(), TIME_ZONE);

   const rows = await prisma.booking.findMany({
     where: {
       courtId,
       profile: { userId },
       status: BookingStatus.COMPLETED,
+      review: null,  // ← exclude bookings already reviewed
       AND: [{ date: { lt: now } }],
     },
     select: {
       id: true,
       date: true,
       endTime: true,
     },
   });
   // ... rest unchanged ...
 }
```

---

## Task 3: Update `services/review-service.ts`

**Files:**

- Modify: `services/review-service.ts`

The service creates reviews on behalf of a logged-in customer. The `bookingId` must come from the customer's session — the `requirePermission` call returns a `user` with their `profileId` (via `findProfileIdByUserId`).

- [ ] **Step 1: Import `findProfileIdByUserId` and `findCustomerBookingByRef`**

Add to existing imports from `@/data/booking-dto`:

```typescript
  findProfileIdByUserId,
  findCustomerBookingByRef,
```

- [ ] **Step 2: Update `createReviewForUser` — resolve `profileId` and accept `bookingId` from caller**

The service needs to know _which_ booking is being reviewed. Update the function signature to accept `bookingId`:

```diff
 export async function createReviewForUser(data: {
   courtId: number;
+  bookingId: string;
   rating: number;
   comment?: string;
 }): Promise<ReviewFormState> {
```

- [ ] **Step 3: Resolve `profileId` and verify booking belongs to user**

```diff
   const user = result.data;

+  const profileId = await findProfileIdByUserId(user.id);
+  if (profileId === null) {
+    return {
+      type: ActionResult.UNEXPECTED,
+      data: null,
+      message: 'No profile linked to your account.',
+    };
+  }
+
+  // Verify the booking belongs to this user and is reviewable
+  const booking = await findCustomerBookingByRef(data.bookingId, user.id);
+  if (!booking) {
+    return {
+      type: ActionResult.FORBIDDEN,
+      data: null,
+      message: 'Booking not found.',
+    };
+  }
+
   const { reviewId } = await createReviewWithCourtUpdate({
     courtId: data.courtId,
+    bookingId: data.bookingId,
     rating: data.rating,
     comment: data.comment ?? '',
   });
```

- [ ] **Step 4: Check `submitReview` action — pass `bookingId` to service**

Check `actions/review-actions.ts` — the `submitReview` action calls `createReviewForUser`. It needs to receive and forward `bookingId`.

```diff
 export async function submitReview(data: {
   courtId: number;
+  bookingId: string;
   rating: number;
   comment?: string;
 }): Promise<ReviewFormState> {
   // ... validation unchanged ...
   const result = await createReviewForUser(parsed.data);
```

And in the `reviewCreateSchema` used for validation, add `bookingId`.

---

## Task 4: Update `data/booking-dto.ts`

**Files:**

- Modify: `data/booking-dto.ts`

- [ ] **Step 1: Add `hasReviewed: boolean` to `CustomerBookingDTO`**

```diff
   status: BookingStatus;
   createdAt: string;
+  hasReviewed: boolean;
 }
```

- [ ] **Step 2: Update `findCustomerBookings` — batch query reviews by `bookingId`**

In `findCustomerBookings`, after the `findMany` call (before the `map`), add a batch review lookup keyed on `bookingId`:

```typescript
// Batch-query reviews by bookingId to avoid N+1
const completedRows = rows.filter((b) => b.status === BookingStatus.COMPLETED);

const reviewedBookingIds = new Set<string>();
if (completedRows.length > 0) {
  const bookingIds = completedRows.map((b) => b.id);
  const reviews = await prisma.review.findMany({
    where: { bookingId: { in: bookingIds } },
    select: { bookingId: true },
  });
  for (const r of reviews) {
    if (r.bookingId) reviewedBookingIds.add(r.bookingId);
  }
}
```

Then in the `map` callback, add `hasReviewed`:

```diff
     status: b.status,
     createdAt: b.createdAt.toISOString(),
+    hasReviewed: reviewedBookingIds.has(b.id),
```

- [ ] **Step 3: Update `findCustomerBookingByRef` — add review lookup + `hasReviewed`**

```diff
   if (!row || row.profile?.userId !== userId) return null;

+  const hasReviewed = !!(await prisma.review.findFirst({
+    where: { bookingId: row.id },
+    select: { id: true },
+  }));

   return {
     // ... existing fields ...
+    hasReviewed,
   };
```

- [ ] **Step 4: Update `findCustomerNextBooking` — add review lookup + `hasReviewed`**

Same pattern as `findCustomerBookingByRef` above.

- [ ] **Step 5: Update `findCustomerPendingReviewCourts` — per-booking logic**

This function returns courts with at least one COMPLETED booking that can still be reviewed. Since reviews are now per-booking, a court qualifies if _any_ of its completed bookings can be reviewed (no review exists for that specific booking yet):

```diff
 export async function findCustomerPendingReviewCourts(
   userId: string,
   now: Date
 ): Promise<PendingReviewCourtDTO[]> {
+  const profile = await prisma.profile.findUnique({
+    where: { userId },
+    select: { id: true },
+  });
+  if (!profile) return [];

   const rows = await prisma.booking.findMany({
     where: { profile: { userId }, status: BookingStatus.COMPLETED },
     orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
     select: {
       id: true,
       date: true,
       endTime: true,
       court: { select: { id: true, name: true } },
+      review: { select: { id: true } },
     },
   });

+  // Get all reviewed bookingIds for this user
+  const reviewedBookingIds = new Set(
+    rows
+      .filter((b) => b.review != null)
+      .map((b) => b.id)
+  );

   const seen = new Map<number, { courtId: number; courtName: string }>();
   for (const b of rows) {
     const endAt = new Date(b.date + 'T' + b.endTime);
     if (Number.isNaN(endAt.getTime()) || endAt >= now) continue;
-    if (!seen.has(b.court.id)) {
+    // Court qualifies if at least one of its bookings is unreviewed
+    if (!seen.has(b.court.id) && !reviewedBookingIds.has(b.id)) {
       seen.set(b.court.id, { courtId: b.court.id, courtName: b.court.name });
     }
   }
   return Array.from(seen.values());
 }
```

---

## Task 5: Update `BookingsClient` — `canReview` guard + pass `bookingId` to dialog

**Files:**

- Modify: `app/(protected)/customer/bookings/_components/bookings-client.tsx`

- [ ] **Step 1: Update `canReview` to check `!booking.hasReviewed`**

```diff
-        const canReview = pastEndTime(booking);
+        const canReview = pastEndTime(booking) && !booking.hasReviewed;
```

- [ ] **Step 2: Pass `bookingId` to the review dialog**

```diff
-        <BookingCard
-          key={booking.uuid}
-          booking={booking}
-          canReview={canReview}
-          onReviewClick={handleReviewClick}
-        />
+        <BookingCard
+          key={booking.uuid}
+          booking={booking}
+          canReview={canReview}
+          onReviewClick={(courtId, courtName) =>
+            handleReviewClick(courtId, courtName, booking.uuid)
+          }
+        />
```

- [ ] **Step 3: Update state and handler to store `bookingId`**

```diff
 interface CourtContext {
   courtId: number;
   courtName: string;
+  bookingId: string;
 }

 function handleReviewClick(courtId: number, courtName: string, bookingId: string) {
-  setCourtContext({ courtId, courtName });
+  setCourtContext({ courtId, courtName, bookingId });
   setDialogOpen(true);
 }
```

- [ ] **Step 4: Pass `bookingId` to `ReviewDialog`**

```diff
       <ReviewDialog
         open={dialogOpen}
         onOpenChange={setDialogOpen}
         courtId={courtContext.courtId}
         courtName={courtContext.courtName}
+        bookingId={courtContext.bookingId}
         onSubmitted={handleSubmitted}
       />
```

---

## Task 6: Update `ReviewDialog` to accept and pass `bookingId`

**Files:**

- Modify: `components/shared/review-dialog.tsx`

- [ ] **Step 1: Add `bookingId` prop**

```diff
 interface ReviewDialogProps {
   open: boolean;
   onOpenChange: (open: boolean) => void;
   courtId: number;
   courtName: string;
+  bookingId: string;
   onSubmitted: () => void;
 }
```

- [ ] **Step 2: Pass `bookingId` in the `submitReview` call**

```diff
   async function handleSubmit(e: React.FormEvent) {
     e.preventDefault();
     const result = await submitReview({
       courtId,
       bookingId,  // ← new
       rating,
       comment,
     });
```

---

## Task 7: Update `review-schema.ts` — add `bookingId` validation

**Files:**

- Modify: `components/shared/_schemas/review-schema.ts`

- [ ] **Step 1: Add `bookingId` to `reviewCreateSchema`**

```diff
 export const reviewCreateSchema = z.object({
   courtId: z.number({ required_error: 'Court is required' }),
+  bookingId: z.string({ required_error: 'Booking ID is required' }),
   rating: z.number().min(1).max(5),
   comment: z.string().optional(),
 });
```

---

## Task 8: Update `prisma/court-seed.ts`

**Files:**

- Modify: `prisma/court-seed.ts`

Seed reviews are for demo data and don't correspond to real bookings. Leave `bookingId` as null (nullable per schema):

- [ ] **Step 1: Update `upsertReview` call — `bookingId` stays unset for seed reviews**

No changes needed — `upsertReview` creates reviews without `bookingId` for seed data (legacy). The `bookingId` column is nullable so this is fine.

---

## Task 9: TypeScript check

- [ ] **Step 1: Run `npx prisma generate && npx tsc --noEmit`**

Expected: No errors.

---

## Task 10: Manual test

- [ ] **Step 1: Start dev server** — `npm run dev`

- [ ] **Step 2: Navigate to completed bookings tab**

Visit `/customer/bookings`, click "Completed" tab.

- [ ] **Step 3: Verify per-booking behavior**

Book Court A 3 times (3 separate completed bookings). Leave a review for Booking #1 — button should disappear for Booking #1 but remain for Bookings #2 and #3.

- [ ] **Step 4: Verify dashboard CTA** — after reviewing Booking #1, if Bookings #2 and #3 still have no reviews, the court should still appear in the pending review list.

---

## Self-Review Checklist

- [ ] `Review.bookingId` added as nullable unique column with `@@index([bookingId])`
- [ ] `Review.booking` relation added pointing to `Booking`
- [ ] `CreateReviewRecordInput`, `createReviewRecord`, `createReviewWithCourtUpdate` all include `bookingId`
- [ ] `submitReview` action and `reviewCreateSchema` include `bookingId`
- [ ] `ReviewDialog` receives and passes `bookingId`
- [ ] `BookingsClient` stores `bookingId` in state and passes to `ReviewDialog`
- [ ] `CustomerBookingDTO.hasReviewed` is keyed on `bookingId` (not `courtId`)
- [ ] `findUserPastBookingsForCourt` filters out bookings that already have a review
- [ ] `findCustomerPendingReviewCourts` uses per-booking review check
- [ ] `npx prisma generate && npx tsc --noEmit` passes with no errors
