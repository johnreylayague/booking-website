# Review Button Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hide the "Leave review" button on completed bookings after the customer has already submitted a review for that court.

**Architecture:** Add a `hasReviewed` boolean to `CustomerBookingDTO` and populate it by batch-querying the `Review` table for each completed booking's `courtId + userId` pair. Update the `canReview` guard in `BookingsClient` to require `!booking.hasReviewed`. Since `Booking` links to `Profile` → `User` while `Review` links directly to `User`, the join path is `booking.profile.userId = review.userId`.

**Tech Stack:** Next.js (App Router), Prisma ORM, React Server/Client Components

**Spec:** No formal spec — this is a bug fix.

---

## File Map

| File                                                                | Responsibility                                                                                                                                        |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data/booking-dto.ts`                                               | Adds `hasReviewed` to `CustomerBookingDTO`, updates `findCustomerBookings`, `findCustomerBookingByRef`, `findCustomerNextBooking` with review lookups |
| `app/(protected)/customer/bookings/_components/bookings-client.tsx` | Updates `canReview` guard to check `!booking.hasReviewed`                                                                                             |

---

## Task 1: Add `hasReviewed` to `CustomerBookingDTO`

**Files:**

- Modify: `data/booking-dto.ts:364-379`

**Interfaces:**

- Produces: `CustomerBookingDTO.hasReviewed: boolean` field available to all callers

- [ ] **Step 1: Add `hasReviewed: boolean` to `CustomerBookingDTO`**

Modify `data/booking-dto.ts` line ~378 (after `createdAt: string`):

```typescript
// BEFORE
  status: BookingStatus;
  createdAt: string;
}
```

```typescript
// AFTER
  status: BookingStatus;
  createdAt: string;
  hasReviewed: boolean;
}
```

---

## Task 2: Update `findCustomerBookings` with batch review lookup

**Files:**

- Modify: `data/booking-dto.ts:397-443`

**Interfaces:**

- Consumes: `userId: string`
- Produces: `CustomerBookingsByGroupDTO` with `hasReviewed` populated on each `CustomerBookingDTO`

- [ ] **Step 1: Update `include` in `findCustomerBookings` to select `profile.userId`**

Modify `data/booking-dto.ts` ~line 403:

```typescript
// BEFORE
    include: {
      court: { select: { id: true, uuid: true, name: true, location: true } },
      profile: { select: { userId: true } },
    },
```

```typescript
// AFTER
    include: {
      court: { select: { id: true, uuid: true, name: true, location: true } },
      profile: { select: { userId: true } },
    },
```

- [ ] **Step 2: Add batch review query after `rows` is fetched**

Insert after the `findMany` call (~line 407, before the `map`):

```typescript
// Batch-query reviews for all completed bookings to avoid N+1
const completedRows = rows.filter(
  (b) => b.status === BookingStatus.COMPLETED && b.profile?.userId
);
const reviewedSet = new Set<string>();

if (completedRows.length > 0) {
  // Dedupe courtId+userId pairs
  const uniquePairs = Array.from(
    new Map(
      completedRows.map((b) => [`${b.court.id}:${b.profile!.userId}`, b])
    ).values()
  ).map(({ court, profile }) => ({
    courtId: court.id,
    userId: profile!.userId,
  }));

  const reviews = await prisma.review.findMany({
    where: {
      OR: uniquePairs.map((p) => ({ courtId: p.courtId, userId: p.userId })),
    },
    select: { courtId: true, userId: true },
  });

  for (const r of reviews) {
    reviewedSet.add(`${r.courtId}:${r.userId}`);
  }
}
```

- [ ] **Step 3: Add `hasReviewed` to the `rows.map()` return object**

Modify the `map` callback (~line 408):

```typescript
// BEFORE
    status: b.status,
    createdAt: b.createdAt.toISOString(),
}));
```

```typescript
// AFTER
    status: b.status,
    createdAt: b.createdAt.toISOString(),
    hasReviewed: b.profile?.userId
      ? reviewedSet.has(`${b.court.id}:${b.profile.userId}`)
      : false,
}));
```

---

## Task 3: Update `findCustomerBookingByRef` with review lookup

**Files:**

- Modify: `data/booking-dto.ts:562-615`

**Interfaces:**

- Consumes: `referenceNumber: string`, `userId: string`
- Produces: `CustomerBookingDTO | null` with `hasReviewed` populated

- [ ] **Step 1: Add review lookup and `hasReviewed` to return object**

Find the return statement inside `findCustomerBookingByRef` (~line 573):

```typescript
// BEFORE
if (!row || row.profile?.userId !== userId) return null;
return {
  uuid: row.id,
  referenceNumber: row.referenceNumber,
  courtId: row.court.id,
  courtUuid: row.court.uuid,
  courtName: row.court.name,
  venue: row.court.location,
  date: formatDate(row.date),
  startTime: formatTime(row.startTime),
  endTime: formatTime(row.endTime),
  subtotal: Number(row.subtotal),
  convenienceFee: Number(row.convenienceFee),
  total: Number(row.total),
  status: row.status,
  createdAt: row.createdAt.toISOString(),
};
```

```typescript
// AFTER
if (!row || row.profile?.userId !== userId) return null;

const review = await prisma.review.findFirst({
  where: { courtId: row.court.id, userId: row.profile!.userId },
  select: { id: true },
});

return {
  uuid: row.id,
  referenceNumber: row.referenceNumber,
  courtId: row.court.id,
  courtUuid: row.court.uuid,
  courtName: row.court.name,
  venue: row.court.location,
  date: formatDate(row.date),
  startTime: formatTime(row.startTime),
  endTime: formatTime(row.endTime),
  subtotal: Number(row.subtotal),
  convenienceFee: Number(row.convenienceFee),
  total: Number(row.total),
  status: row.status,
  createdAt: row.createdAt.toISOString(),
  hasReviewed: review !== null,
};
```

---

## Task 4: Update `findCustomerNextBooking` with review lookup

**Files:**

- Modify: `data/booking-dto.ts:453-481`

**Interfaces:**

- Consumes: `userId: string`
- Produces: `CustomerBookingDTO | null` with `hasReviewed` populated

- [ ] **Step 1: Add review lookup and `hasReviewed` to return object**

Find the return statement inside `findCustomerNextBooking` (~line 464):

```typescript
// BEFORE
return {
  uuid: row.id,
  referenceNumber: row.referenceNumber,
  courtId: row.court.id,
  courtUuid: row.court.uuid,
  courtName: row.court.name,
  venue: row.court.location,
  date: formatDate(row.date),
  startTime: formatTime(row.startTime),
  endTime: formatTime(row.endTime),
  subtotal: Number(row.subtotal),
  convenienceFee: Number(row.convenienceFee),
  total: Number(row.total),
  status: row.status,
  createdAt: row.createdAt.toISOString(),
};
```

```typescript
// AFTER
const review = await prisma.review.findFirst({
  where: { courtId: row.court.id, userId: row.profile!.userId },
  select: { id: true },
});

return {
  uuid: row.id,
  referenceNumber: row.referenceNumber,
  courtId: row.court.id,
  courtUuid: row.court.uuid,
  courtName: row.court.name,
  venue: row.court.location,
  date: formatDate(row.date),
  startTime: formatTime(row.startTime),
  endTime: formatTime(row.endTime),
  subtotal: Number(row.subtotal),
  convenienceFee: Number(row.convenienceFee),
  total: Number(row.total),
  status: row.status,
  createdAt: row.createdAt.toISOString(),
  hasReviewed: review !== null,
};
```

---

## Task 5: Update `canReview` guard in `BookingsClient`

**Files:**

- Modify: `app/(protected)/customer/bookings/_components/bookings-client.tsx:39`

**Interfaces:**

- Consumes: `booking: CustomerBookingDTO` (now with `hasReviewed`)
- Produces: `"Leave review"` button hidden when `hasReviewed === true`

- [ ] **Step 1: Update `canReview` to check `!booking.hasReviewed`**

```typescript
// BEFORE (line 39)
const canReview = pastEndTime(booking);
```

```typescript
// AFTER (line 39)
const canReview = pastEndTime(booking) && !booking.hasReviewed;
```

---

## Task 6: Verify with TypeScript build

- [ ] **Step 1: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: No errors related to `hasReviewed`

---

## Task 7: Manual verification

- [ ] **Step 1: Start dev server**

Run: `npm run dev`

- [ ] **Step 2: Navigate to completed bookings tab**

Visit `/customer/bookings`, click the "Completed" tab.

- [ ] **Step 3: Verify button is hidden after review**

Find a completed booking that has already been reviewed — the "Leave review" button should NOT appear. Find a completed booking without a review — the button should still appear.

---

## Self-Review Checklist

- [ ] `CustomerBookingDTO` has `hasReviewed: boolean` in all three functions that return it
- [ ] `findCustomerBookings` uses a batch query (not N+1) for review lookups
- [ ] `canReview` in `BookingsClient` checks both `pastEndTime` AND `!hasReviewed`
- [ ] `findCustomerNextBooking` also updated (used by customer dashboard)
- [ ] No TypeScript errors after changes
- [ ] No hardcoded strings or placeholder comments
