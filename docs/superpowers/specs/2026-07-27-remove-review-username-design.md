# Remove userName from Review Table — Design

## Overview

Remove the denormalized `userName` column from the `Review` table. Display names are resolved via JOIN to the `User` table instead.

---

## Changes

### 1. Prisma Schema

**File:** `prisma/schema.prisma`

Remove from `Review` model:
```prisma
userName  String   @db.Text
```

The `userId String` field and `user User @relation(...)` remain unchanged.

### 2. Data Layer

**File:** `data/review-dto.ts`

Update `getReviewsDTO` to JOIN the `User` table:

```typescript
export async function getReviewsDTO(courtDbId: number) {
  const reviews = await prisma.review.findMany({
    where: { courtId: courtDbId },
    include: { user: true },
    orderBy: { createdAt: 'desc' },
  });

  return reviews.map((r) => ({
    id: r.uuid,
    courtId: r.courtId.toString(),
    userId: r.userId,
    userName: r.user.name,   // <-- resolved via JOIN
    rating: Number(r.rating),
    comment: r.comment,
    createdAt: r.createdAt.toISOString(),
  }));
}
```

### 3. Seed Data

**File:** `prisma/seed.ts`

Remove `userName` field from each review object in the seed.

---

## What Does NOT Change

- `lib/types.ts` — `Review` interface keeps `userName: string` (DTO still returns it)
- `components/shared/review-card.tsx` — uses `review.userName`, no change needed
- UI layer — no changes, receives same shape from DTO

---

## Out of Scope

- Changing how booking userName is handled (Booking.userName is separate)
- Adding fallback logic if user.name is null/empty

---

## Implementation Order

1. Remove `userName` from `Review` model in `prisma/schema.prisma`
2. Update `data/review-dto.ts` to JOIN user and map `user.name`
3. Remove `userName` from review seed data in `prisma/seed.ts`
4. Run migration
