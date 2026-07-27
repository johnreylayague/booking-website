# Court Reviews Display Feature — Design

## Overview

Add display-only reviews to the court detail page. Reviews are seeded directly to the database (no user-facing submission form yet).

---

## Database Schema

### New: `Review` table

```prisma
model Review {
  id        Int      @id @default(autoincrement())
  uuid      String   @unique @default(uuid())
  courtId   Int
  userId    String
  userName  String   @db.Text
  rating    Decimal  @db.Decimal(2, 1)
  comment   String   @db.Text
  createdAt DateTime @default(now())

  court Court @relation(fields: [courtId], references: [id], onDelete: Cascade)

  @@index([courtId])
  @@map("review")
}
```

- `courtId` references `Court.id` — one court has many reviews
- `rating` uses `Decimal(2,1)` to support 0.0–5.0 ratings (e.g., 4.5)
- `userName` stored denormalized to avoid joins on display
- Existing `Court.rating` and `Court.reviewCount` fields are pre-existing; seeding script will populate them

---

## Data Layer

### File: `data/review-dto.ts` (new)

```typescript
import 'server-only';
import { prisma } from '@/lib/prisma';

export async function getReviewsDTO(courtDbId: number) {
  const reviews = await prisma.review.findMany({
    where: { courtId: courtDbId },
    orderBy: { createdAt: 'desc' },
  });

  return reviews.map((r) => ({
    id: r.uuid,
    courtId: r.courtId.toString(),
    userId: r.userId,
    userName: r.userName,
    rating: Number(r.rating),
    comment: r.comment,
    createdAt: r.createdAt.toISOString(),
  }));
}
```

Returns array matching `Review` interface from `lib/types.ts`.

### Integration with court-dto.ts

`getCourtDTO` does not change. Reviews are fetched separately in the page.

---

## UI

### Page: `app/(public)/courts/[id]/page.tsx`

Uncomment existing reviews section:

```tsx
{reviews.length > 0 && (
  <div>
    <h2 className="font-heading text-xl font-semibold">Reviews</h2>
    <div className="mt-4 space-y-4">
      {reviews.map((review) => (
        <ReviewCard key={review.id} review={review} />
      ))}
    </div>
  </div>
)}
```

Page component fetches reviews via `getReviewsDTO(court.venueDbId)` (uses the numeric DB id).

### Component: `ReviewCard`

Needs to be created at `components/shared/review-card.tsx`. Props: `review: Review` from `lib/types`.

---

## Seed Data

Reviews are seeded directly via SQL/migration. `Court.rating` and `Court.reviewCount` are pre-existing on the Court table and can be updated manually or via seed script.

---

## Implementation Order

1. Add `Review` model to Prisma schema, run migration
2. Create `data/review-dto.ts` with `getReviewsDTO`
3. Create `ReviewCard` component
4. Update court detail page to fetch and display reviews
5. Seed sample reviews

---

## Out of Scope (for now)

- User-facing review submission form
- Automatic update of `Court.rating` / `Court.reviewCount` on new review
- Review moderation or deletion UI
