# Review Button Fix — Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hide the "Leave review" button on each completed booking after the customer has already submitted a review for that specific booking.

**Architecture:** Four-part fix:

1. Migrate `Review.userId` (→ `User.id`, String) to `Review.profileId` (→ `Profile.id`, Int) — matches how `Booking` links to users.
2. Add `bookingId` column to `Review` table — links each review to the specific `Booking` it belongs to.
3. Add `hasReviewed: boolean` to `CustomerBookingDTO` — keyed on `bookingId`.
4. Update `canReview` guard to `pastEndTime(booking) && !booking.hasReviewed`.

**Review → Booking relationship:** Each review belongs to one booking. A booking can only have one review (one-to-one via `bookingId`). The button on Booking #3 only disappears after Booking #3 specifically is reviewed — reviewing Booking #1 does not affect Booking #3.

**Tech Stack:** Next.js (App Router), Prisma ORM, MySQL/MariaDB

---

## Schema: `Review` — `userId` → `profileId` + `bookingId`

**⚠️ Run migration before any code changes.**

```bash
npx prisma migrate dev --name review_use_profileid_and_add_bookingid
```

**`prisma/schema.prisma` changes:**

```diff
 model Review {
   id        Int      @id @default(autoincrement())
   uuid      String   @unique @default(uuid())
   courtId   Int
+  profileId Int?
+  bookingId String?  @unique
   rating    Decimal  @db.Decimal(2, 1)
   comment   String   @db.Text
   createdAt DateTime @default(now())
   court     Court    @relation(fields: [courtId], references: [id], onDelete: Cascade)
-  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
+  profile   Profile?  @relation(fields: [profileId], references: [id], onDelete: Cascade)
+  booking   Booking? @relation(fields: [bookingId], references: [id], onDelete: Cascade)

   @@index([courtId])
-  @@index([userId])
+  @@index([profileId])
+  @@index([bookingId])
   @@map("review")
 }
```

> `profileId` is nullable — legacy seed reviews may not have a profile. `bookingId` is nullable + unique — seed reviews have no booking, and each booking can only have one review.

---

## File Map

| File                                                                | Responsibility                                                          |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `prisma/schema.prisma`                                              | Add `profileId` and `bookingId` columns                                 |
| `data/review-dto.ts`                                                | Update all `userId` → `profileId`, add `bookingId` to review creation   |
| `services/review-service.ts`                                        | Resolve `user.id` → `profileId`, pass `bookingId` when creating         |
| `data/booking-dto.ts`                                               | `hasReviewed` keyed on `bookingId`, update functions                    |
| `prisma/court-seed.ts`                                              | Pass `profileId` (not `userId`) to seed reviews, `bookingId` stays null |
| `app/(protected)/customer/bookings/_components/bookings-client.tsx` | `canReview` guard, pass `bookingId` to dialog                           |
| `components/shared/review-dialog.tsx`                               | Receive and pass `bookingId`                                            |
| `components/shared/_schemas/review-schema.ts`                       | Add `bookingId` to schema                                               |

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
+  profileId Int?
+  bookingId String?  @unique
   rating    Decimal  @db.Decimal(2, 1)
   comment   String   @db.Text
   createdAt DateTime @default(now())
   court     Court    @relation(fields: [courtId], references: [id], onDelete: Cascade)
-  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
+  profile   Profile?  @relation(fields: [profileId], references: [id], onDelete: Cascade)
+  booking   Booking? @relation(fields: [bookingId], references: [id], onDelete: Cascade)

   @@index([courtId])
-  @@index([userId])
+  @@index([profileId])
+  @@index([bookingId])
   @@map("review")
 }
```

- [ ] **Step 2: Run Prisma migrate**

Run: `npx prisma migrate dev --name review_use_profileid_and_add_bookingid`
Expected: Migration file created, database updated

---

## Task 2: Update `data/review-dto.ts`

**Files:**

- Modify: `data/review-dto.ts`

**Interfaces:**

- Consumes: `CreateReviewRecordInput { courtId, profileId, bookingId, rating, comment }`
- Produces: `ReviewDTO { uuid, bookingId, profileId, userName, rating, comment, createdAt }`

- [ ] **Step 1: Update `ReviewDTO` — replace `userId` with `profileId`, add `bookingId`**

```diff
 export interface ReviewDTO {
   uuid: string;
+  bookingId: string | null;
+  profileId: number | null;
   userName: string;
   rating: number;
   comment: string | null;
   createdAt: string;
 }
```

- [ ] **Step 2: Update `getReviewsDTO` — include `profile` instead of `user`**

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
+    profileId: r.profileId,
-    userId: r.userId,
-    userName: r.user.name,
+    userName: r.profile?.user?.name ?? 'Unknown',
     rating: Number(r.rating),
     comment: r.comment,
     createdAt: r.createdAt.toISOString(),
   }));
 }
```

- [ ] **Step 3: Update `CreateReviewRecordInput` — `userId` → `profileId`, add `bookingId`**

```diff
 export interface CreateReviewRecordInput {
   courtId: number;
+  profileId: number;
+  bookingId: string;
   rating: number;
   comment: string;
 }
```

- [ ] **Step 4: Update `createReviewRecord` — `userId` → `profileId`, add `bookingId`**

```diff
 export async function createReviewRecord(data: {
   courtId: number;
+  profileId: number;
+  bookingId: string;
   rating: number;
   comment: string;
 }): Promise<{ reviewId: string }> {
   const review = await prisma.review.create({
     data: {
       courtId: data.courtId,
+      profileId: data.profileId,
+      bookingId: data.bookingId,
       rating: data.rating,
       comment: data.comment,
     },
   });
   return { reviewId: review.uuid };
 }
```

- [ ] **Step 5: Update `createReviewWithCourtUpdate` — `userId` → `profileId`, add `bookingId`**

```diff
 export async function createReviewWithCourtUpdate(data: {
   courtId: number;
+  profileId: number;
+  bookingId: string;
   rating: number;
   comment: string;
 }): Promise<{ reviewId: string }> {
   return prisma.$transaction(async (tx) => {
     const review = await tx.review.create({
       data: {
         courtId: data.courtId,
+        profileId: data.profileId,
+        bookingId: data.bookingId,
         rating: data.rating,
         comment: data.comment,
       },
     });
     // ... court aggregate update unchanged ...
   });
 }
```

- [ ] **Step 6: Update `findUserPastBookingsForCourt` — filter out already-reviewed bookings by `bookingId`**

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
+      review: null,  // ← exclude bookings already reviewed (per-booking)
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

- [ ] **Step 1: Import `findProfileIdByUserId` and `findCustomerBookingByRef`**

Add to imports from `@/data/booking-dto`:

```typescript
  findProfileIdByUserId,
  findCustomerBookingByRef,
```

- [ ] **Step 2: Update `createReviewForUser` signature — add `bookingId` parameter**

```diff
 export async function createReviewForUser(data: {
   courtId: number;
+  bookingId: string;
   rating: number;
   comment?: string;
 }): Promise<ReviewFormState> {
```

- [ ] **Step 3: Resolve `profileId` from `user.id`, verify booking belongs to user**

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
+  // Verify the booking belongs to this user
+  const booking = await findCustomerBookingByRef(data.bookingId, user.id);
+  if (!booking) {
+    return {
+      type: ActionResult.FORBIDDEN,
+      data: null,
+      message: 'Booking not found.',
+    };
+  }

   const { reviewId } = await createReviewWithCourtUpdate({
     courtId: data.courtId,
+    bookingId: data.bookingId,
+    profileId,
     rating: data.rating,
     comment: data.comment ?? '',
   });
```

---

## Task 4: Update `actions/review-actions.ts`

**Files:**

- Modify: `actions/review-actions.ts`

- [ ] **Step 1: Add `bookingId` to `submitReview` and pass to service**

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

- [ ] **Step 2: Update `reviewCreateSchema` import — `bookingId` is added there instead**

No change here — the schema update is in Task 6.

---

## Task 5: Update `data/booking-dto.ts`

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

After the `findMany` call (before the `map`), add:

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

Then in the `map` callback:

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

Same pattern as `findCustomerBookingByRef`.

- [ ] **Step 5: Update `findCustomerPendingReviewCourts` — per-booking review check**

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

+  // Build set of already-reviewed bookingIds for this user
+  const reviewedBookingIds = new Set(
+    rows.filter((b) => b.review != null).map((b) => b.id)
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

## Task 6: Update `bookings-client.tsx`

**Files:**

- Modify: `app/(protected)/customer/bookings/_components/bookings-client.tsx`

- [ ] **Step 1: Update `canReview` — add `!booking.hasReviewed`**

```diff
-        const canReview = pastEndTime(booking);
+        const canReview = pastEndTime(booking) && !booking.hasReviewed;
```

- [ ] **Step 2: Update `CourtContext` type — add `bookingId`**

```diff
 interface CourtContext {
   courtId: number;
   courtName: string;
+  bookingId: string;
 }
```

- [ ] **Step 3: Update `handleReviewClick` — pass `bookingId`**

```diff
-        onReviewClick={handleReviewClick}
+        onReviewClick={(courtId, courtName, bookingId) =>
+          handleReviewClick(courtId, courtName, bookingId)
+        }
```

```diff
-  function handleReviewClick(courtId: number, courtName: string) {
-    setCourtContext({ courtId, courtName });
+  function handleReviewClick(
+    courtId: number,
+    courtName: string,
+    bookingId: string
+  ) {
+    setCourtContext({ courtId, courtName, bookingId });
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

## Task 7: Update `ReviewDialog`

**Files:**

- Modify: `components/shared/review-dialog.tsx`

- [ ] **Step 1: Add `bookingId` prop to `ReviewDialogProps`**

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

- [ ] **Step 2: Destructure `bookingId` from props** — in the component function signature.

- [ ] **Step 3: Pass `bookingId` to `submitReview` in `handleSubmit`**

```diff
   async function handleSubmit(e: React.FormEvent) {
     e.preventDefault();
     const result = await submitReview({
       courtId,
       bookingId,
       rating,
       comment,
     });
```

---

## Task 8: Update `review-schema.ts`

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

## Task 9: Update `prisma/court-seed.ts`

**Files:**

- Modify: `prisma/court-seed.ts`

Seed reviews are demo data without real bookings — `bookingId` stays null. But `userId` → `profileId`.

- [ ] **Step 1: Update `upsertReview` — `userId` → `profileId`, `bookingId` stays unset**

```diff
-async function upsertReview(tx: Prisma.TransactionClient, def: ReviewDef, courtId: number, userId: string) {
-  const existing = await tx.review.findFirst({ where: { courtId, userId, comment: def.comment } });
+async function upsertReview(tx: Prisma.TransactionClient, def: ReviewDef, courtId: number, profileId: number) {
+  const existing = await tx.review.findFirst({ where: { courtId, profileId, comment: def.comment } });
   if (existing) {
     return tx.review.update({ where: { id: existing.id }, data: { rating: def.rating } });
   }
-  return tx.review.create({ data: { courtId, userId, rating: def.rating, comment: def.comment } });
+  return tx.review.create({ data: { courtId, profileId, rating: def.rating, comment: def.comment } });
}
```

- [ ] **Step 2: Update call site — pass `testUser.profile.id` instead of `testUser.id`**

```diff
-      await upsertReview(tx, def, courtId, testUser.id);
+      await upsertReview(tx, def, courtId, testUser.profile.id);
```

> **Note:** `ensureTestUser(tx)` creates a `User` and a linked `Profile`. Verify it returns the `Profile` record. If not, update it to select and return `profile.id`.

---

## Task 10: TypeScript check

- [ ] **Step 1: Run `npx prisma generate && npx tsc --noEmit`**

Expected: No errors.

---

## Task 11: Manual test

- [ ] **Step 1: Start dev server** — `npm run dev`

- [ ] **Step 2: Submit a review for a completed booking** — button should disappear for that booking only after submission

- [ ] **Step 3: Per-booking behavior** — book the same court 3 times, review booking #1 — button disappears for #1 but stays for #2 and #3

- [ ] **Step 4: Verify dashboard** — pending review count decreases correctly based on per-booking review status

---

## Self-Review Checklist

- [ ] Schema: `profileId Int?` and `bookingId String? @unique` added to `Review`
- [ ] `Review.profile` relation points to `Profile`, `Review.booking` relation points to `Booking`
- [ ] `review-dto.ts` — all functions use `profileId` (not `userId`), `createReviewRecord`/`createReviewWithCourtUpdate` include `bookingId`
- [ ] `findUserPastBookingsForCourt` filters out already-reviewed bookings via `review: null`
- [ ] `services/review-service.ts` — resolves `user.id` → `profileId`, verifies booking ownership, passes `bookingId`
- [ ] `actions/review-actions.ts` — passes `bookingId` to service
- [ ] `review-schema.ts` — `bookingId` in `reviewCreateSchema`
- [ ] `ReviewDialog` — receives and passes `bookingId`
- [ ] `BookingsClient` — stores `bookingId` in state, passes to `ReviewDialog`
- [ ] `CustomerBookingDTO.hasReviewed` is keyed on `bookingId`
- [ ] `findCustomerPendingReviewCourts` — per-booking review check
- [ ] `court-seed.ts` — uses `profileId`, `bookingId` null for seed reviews
- [ ] `npx prisma generate && npx tsc --noEmit` passes with no errors
