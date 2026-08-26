# Review Button Fix — Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hide the "Leave review" button on completed bookings after the customer has already submitted a review for that court.

**Architecture:** Three-part fix:

1. Migrate `Review.userId` (→ `User.id`, String) to `Review.profileId` (→ `Profile.id`, Int), matching how `Booking` links to users via `profile.userId`.
2. Add `hasReviewed: boolean` to `CustomerBookingDTO` — populated by joining the review table using `profileId`.
3. Update `canReview` guard to `pastEndTime(booking) && !booking.hasReviewed`.

**Tech Stack:** Next.js (App Router), Prisma ORM, MySQL/MariaDB

---

## Schema: `Review` → `profileId` Migration

**⚠️ Run migration before any code changes.**

```bash
npx prisma migrate dev --name change_review_userId_to_profileId
```

**`prisma/schema.prisma` changes:**

```diff
 model Review {
   id        Int      @id @default(autoincrement())
   uuid      String   @unique @default(uuid())
   courtId   Int
-  userId    String
+  profileId Int?
   rating    Decimal  @db.Decimal(2, 1)
   comment   String   @db.Text
   createdAt DateTime @default(now())
   court     Court    @relation(fields: [courtId], references: [id], onDelete: Cascade)
-  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
+  profile   Profile?  @relation(fields: [profileId], references: [id], onDelete: Cascade)

   @@index([courtId])
-  @@index([userId])
+  @@index([profileId])
   @@map("review")
 }
```

> **Note:** `profileId` is nullable — some legacy seed reviews may not have a profile. Handle in code with `??`.

---

## File Map

| File                                                                | Responsibility                                                         |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `prisma/schema.prisma`                                              | `userId` → `profileId`                                                 |
| `data/review-dto.ts`                                                | Update all `userId` → `profileId` in review queries                    |
| `data/booking-dto.ts`                                               | Update `findCustomerPendingReviewCourts` and add `hasReviewed` to DTOs |
| `services/review-service.ts`                                        | Resolve `user.id` → `profileId` before creating review                 |
| `prisma/court-seed.ts`                                              | Pass `profileId` instead of `userId` to seed reviews                   |
| `app/(protected)/customer/bookings/_components/bookings-client.tsx` | `canReview` guard                                                      |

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
-  userId    String
+  profileId Int?
   rating    Decimal  @db.Decimal(2, 1)
   comment   String   @db.Text
   createdAt DateTime @default(now())
   court     Court    @relation(fields: [courtId], references: [id], onDelete: Cascade)
-  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
+  profile   Profile?  @relation(fields: [profileId], references: [id], onDelete: Cascade)

   @@index([courtId])
-  @@index([userId])
+  @@index([profileId])
   @@map("review")
 }
```

- [ ] **Step 2: Run Prisma migrate**

Run: `npx prisma migrate dev --name change_review_userId_to_profileId`
Expected: Migration file created, database updated

---

## Task 2: Update `data/review-dto.ts`

**Files:**

- Modify: `data/review-dto.ts`

**Interfaces:**

- Consumes: `CreateReviewRecordInput { courtId, profileId, rating, comment }`
- Produces: `ReviewDTO { uuid, profileId, userName, rating, comment, createdAt }`

- [ ] **Step 1: Update `ReviewDTO` — replace `userId: string` with `profileId: number`**

```diff
 export interface ReviewDTO {
   uuid: string;
-  userId: string;
+  profileId: number;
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
-    userId: r.userId,
-    userName: r.user.name,
+    profileId: r.profileId!,
+    userName: r.profile?.user?.name ?? 'Unknown',
     rating: Number(r.rating),
     comment: r.comment,
     createdAt: r.createdAt.toISOString(),
   }));
 }
```

- [ ] **Step 3: Update `CreateReviewRecordInput` — `userId` → `profileId`**

```diff
 export interface CreateReviewRecordInput {
   courtId: number;
-  userId: string;
+  profileId: number;
   rating: number;
   comment: string;
 }
```

- [ ] **Step 4: Update `createReviewRecord` — `userId` → `profileId`**

```diff
 export async function createReviewRecord(data: {
   courtId: number;
-  userId: string;
+  profileId: number;
   rating: number;
   comment: string;
 }): Promise<{ reviewId: string }> {
   const review = await prisma.review.create({
     data: {
       courtId: data.courtId,
-      userId: data.userId,
+      profileId: data.profileId,
       rating: data.rating,
       comment: data.comment,
     },
   });
   return { reviewId: review.uuid };
 }
```

- [ ] **Step 5: Update `createReviewWithCourtUpdate` — `userId` → `profileId`**

```diff
 export async function createReviewWithCourtUpdate(data: {
   courtId: number;
-  userId: string;
+  profileId: number;
   rating: number;
   comment: string;
 }): Promise<{ reviewId: string }> {
   return prisma.$transaction(async (tx) => {
     const review = await tx.review.create({
       data: {
         courtId: data.courtId,
-        userId: data.userId,
+        profileId: data.profileId,
         rating: data.rating,
         comment: data.comment,
       },
     });
     // ... rest unchanged
   });
 }
```

- [ ] **Step 6: Update `findUserPastBookingsForCourt` — parameter stays `userId: string` (uses Profile relation for booking filter, unchanged)**

No changes needed — this function filters bookings by `profile: { userId }` (via Profile → User), which is unaffected by the Review schema change.

---

## Task 3: Update `services/review-service.ts`

**Files:**

- Modify: `services/review-service.ts`

- [ ] **Step 1: Import `findProfileIdByUserId` from `@/data/booking-dto`**

Add to existing import from `@/data/booking-dto` (line 3-7):

```typescript
  findProfileIdByUserId,
```

- [ ] **Step 2: Resolve `user.id` → `profileId` before calling `createReviewWithCourtUpdate`**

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
   const { reviewId } = await createReviewWithCourtUpdate({
     courtId: data.courtId,
-    userId: user.id,
+    profileId,
     rating: data.rating,
     comment: data.comment ?? '',
   });
```

---

## Task 4: Update `prisma/court-seed.ts`

**Files:**

- Modify: `prisma/court-seed.ts`

- [ ] **Step 1: Update `upsertReview` signature and body — `userId` → `profileId`**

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

> **Note:** `testUser` is created via `ensureTestUser(tx)` which creates a `Profile` linked to the `User`. Check that `ensureTestUser` returns an object with `.profile.id`. If it only returns the `User` record, update it to also select and return the linked `Profile`.

---

## Task 5: Update `data/booking-dto.ts` — `hasReviewed` + `findCustomerPendingReviewCourts`

**Files:**

- Modify: `data/booking-dto.ts`

- [ ] **Step 1: Add `hasReviewed: boolean` to `CustomerBookingDTO` (after `createdAt: string`)**

```diff
   status: BookingStatus;
   createdAt: string;
+  hasReviewed: boolean;
 }
```

- [ ] **Step 2: Update `findCustomerBookings` — add batch review lookup and `hasReviewed`**

In `findCustomerBookings`, after the `findMany` call (before the `map`), add:

```typescript
// Batch-query reviews for all completed bookings to avoid N+1
const completedRows = rows.filter(
  (b) => b.status === BookingStatus.COMPLETED && b.profile?.userId
);
const reviewedSet = new Set<string>();

if (completedRows.length > 0) {
  const uniquePairs = Array.from(
    new Map(
      completedRows.map((b) => [`${b.court.id}:${b.profile!.userId}`, b])
    ).values()
  ).map(({ court, profile }) => ({
    courtId: court.id,
    userId: profile!.userId,
  }));

  // Find profileIds for these users first
  const users = await prisma.user.findMany({
    where: { id: { in: [...new Set(uniquePairs.map((p) => p.userId))] } },
    select: { id: true, profile: { select: { id: true } } },
  });
  const userToProfile = new Map(users.map((u) => [u.id, u.profile?.id]));
  const profilePairs = uniquePairs
    .map((p) => ({
      courtId: p.courtId,
      profileId: userToProfile.get(p.userId),
    }))
    .filter(
      (p): p is { courtId: number; profileId: number } =>
        p.profileId !== undefined
    );

  if (profilePairs.length > 0) {
    const reviews = await prisma.review.findMany({
      where: {
        OR: profilePairs.map((p) => ({
          courtId: p.courtId,
          profileId: p.profileId,
        })),
      },
      select: { courtId: true, profileId: true },
    });
    for (const r of reviews) {
      reviewedSet.add(`${r.courtId}:${r.profileId}`);
    }
  }
}
```

Then in the `map` callback, add `hasReviewed`:

```diff
     status: b.status,
     createdAt: b.createdAt.toISOString(),
+    hasReviewed: b.profile?.userId && b.profile?.userId
+      ? reviewedSet.has(`${b.court.id}:${userToProfile.get(b.profile.userId)}`)
+      : false,
```

- [ ] **Step 3: Update `findCustomerBookingByRef` — add review lookup + `hasReviewed`**

```diff
   if (!row || row.profile?.userId !== userId) return null;

+  const user = await prisma.user.findUnique({
+    where: { id: userId },
+    select: { profile: { select: { id: true } } },
+  });
+  const profileId = user?.profile?.id;
+  const hasReviewed = profileId
+    ? !!(await prisma.review.findFirst({
+        where: { courtId: row.court.id, profileId },
+        select: { id: true },
+      }))
+    : false;

   return {
     // ... existing fields ...
+    hasReviewed,
   };
```

- [ ] **Step 4: Update `findCustomerNextBooking` — add review lookup + `hasReviewed`**

Same pattern as `findCustomerBookingByRef` above — add `profileId` lookup then `hasReviewed`.

- [ ] **Step 5: Update `findCustomerPendingReviewCourts` — use `profileId` for review existence check**

Current implementation queries all completed bookings with passed end time and returns the court list — but it doesn't check if a review already exists. Fix:

```diff
 export async function findCustomerPendingReviewCourts(
   userId: string,
   now: Date
 ): Promise<PendingReviewCourtDTO[]> {
+  // First get the profileId for this user
+  const profile = await prisma.profile.findUnique({
+    where: { userId },
+    select: { id: true },
+  });
+  if (!profile) return [];

   const rows = await prisma.booking.findMany({
     where: { profile: { userId }, status: BookingStatus.COMPLETED },
     orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
     select: {
       date: true,
       endTime: true,
       court: { select: { id: true, name: true } },
     },
   });

   const seen = new Map<number, { courtId: number; courtName: string }>();
+  // Fetch all existing reviews for this user in one query
+  const existingReviews = await prisma.review.findMany({
+    where: { profileId: profile.id },
+    select: { courtId: true },
+  });
+  const reviewedCourtIds = new Set(existingReviews.map((r) => r.courtId));

   for (const b of rows) {
     const endAt = new Date(b.date + 'T' + b.endTime);
     if (Number.isNaN(endAt.getTime()) || endAt >= now) continue;
-    if (!seen.has(b.court.id)) {
+    // Only include if no review exists for this court + profile
+    if (!seen.has(b.court.id) && !reviewedCourtIds.has(b.court.id)) {
       seen.set(b.court.id, { courtId: b.court.id, courtName: b.court.name });
     }
   }
   return Array.from(seen.values());
 }
```

---

## Task 6: Update `bookings-client.tsx` — `canReview` guard

**Files:**

- Modify: `app/(protected)/customer/bookings/_components/bookings-client.tsx:39`

- [ ] **Step 1: Update `canReview` to check `!booking.hasReviewed`**

```diff
-        const canReview = pastEndTime(booking);
+        const canReview = pastEndTime(booking) && !booking.hasReviewed;
```

---

## Task 7: TypeScript check

- [ ] **Step 1: Run `npx tsc --noEmit`**

Expected: No errors. If errors related to generated Prisma types, run `npx prisma generate` first.

---

## Task 8: Test

- [ ] **Step 1: Start dev server** — `npm run dev`

- [ ] **Step 2: Submit a review for a completed booking** — button should disappear after submission

- [ ] **Step 3: Verify dashboard** — pending review count should decrease after submitting a review

---

## Self-Review Checklist

- [ ] Schema migration changes `userId: String` → `profileId: Int?` on `Review`
- [ ] All `review-dto.ts` functions use `profileId` (not `userId`)
- [ ] `review-service.ts` resolves `user.id` → `profileId` before creating review
- [ ] `court-seed.ts` passes `profileId` (not `userId`) when seeding reviews
- [ ] `CustomerBookingDTO.hasReviewed` is set in `findCustomerBookings`, `findCustomerBookingByRef`, `findCustomerNextBooking`
- [ ] `findCustomerPendingReviewCourts` excludes courts that already have a review
- [ ] `canReview` = `pastEndTime(booking) && !booking.hasReviewed`
- [ ] `npx prisma generate && npx tsc --noEmit` passes with no errors
