# Court Reviews Display Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Display reviews on the court detail page with a new Review table and data layer.

**Architecture:** Create a `Review` Prisma model and `getReviewsDTO` function. The court detail page fetches reviews separately using the court's numeric DB id. `ReviewCard` component renders each review.

**Tech Stack:** Prisma ORM, MySQL, Next.js App Router (server components), TypeScript

---

## File Map

| File | Action |
|------|--------|
| `prisma/schema.prisma` | Modify — add Review model |
| `prisma/migrations/` | Create — migration output |
| `data/review-dto.ts` | Create — getReviewsDTO function |
| `data/court-dto.ts` | Modify — add `courtDbId` to CourtDTO interface and return |
| `components/shared/review-card.tsx` | Create — ReviewCard component |
| `app/(public)/courts/[id]/page.tsx` | Modify — fetch reviews, add courtDbId prop |

---

## Spec Correction

The spec incorrectly referenced `court.venueDbId`. `CourtDTO` does not expose the court's numeric database id. We must add `courtDbId` (the `Court.id` from Prisma) to `CourtDTO` and return it from `getCourtDTO`.

---

## Tasks

### Task 1: Add Review model to Prisma schema

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Add Review model to schema**

Add after the `BlockedSlot` model (line 105):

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

- [ ] **Step 2: Run Prisma migration**

```bash
npx prisma migrate dev --name add_review_table
```

Expected: Migration created successfully, applies to database.

---

### Task 2: Add courtDbId to CourtDTO

**Files:**
- Modify: `data/court-dto.ts:5-31` (CourtDTO interface)
- Modify: `data/court-dto.ts:45-79` (return object)

- [ ] **Step 1: Add courtDbId to CourtDTO interface**

In the `CourtDTO` interface, add after line 6:

```typescript
courtDbId: number;
```

- [ ] **Step 2: Add courtDbId to return object**

In the return object of `getCourtDTO`, add after line 47:

```typescript
courtDbId: court.id,
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: No errors in `data/court-dto.ts`

---

### Task 3: Create data/review-dto.ts

**Files:**
- Create: `data/review-dto.ts`

- [ ] **Step 1: Write the getReviewsDTO function**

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

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: No errors in `data/review-dto.ts`

---

### Task 4: Create ReviewCard component

**Files:**
- Create: `components/shared/review-card.tsx`

- [ ] **Step 1: Write the ReviewCard component**

```tsx
import { Review } from '@/lib/types';
import { StarIcon } from 'lucide-react';

interface ReviewCardProps {
  review: Review;
}

export function ReviewCard({ review }: ReviewCardProps) {
  return (
    <div className="rounded-lg border p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-medium">{review.userName}</span>
          <div className="flex items-center gap-1 text-amber-500">
            <StarIcon className="size-4 fill-current" />
            <span className="text-sm font-medium">{review.rating.toFixed(1)}</span>
          </div>
        </div>
        <span className="text-sm text-muted-foreground">
          {new Date(review.createdAt).toLocaleDateString()}
        </span>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{review.comment}</p>
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: No errors in `components/shared/review-card.tsx`

---

### Task 5: Update court detail page to fetch and display reviews

**Files:**
- Modify: `app/(public)/courts/[id]/page.tsx`

- [ ] **Step 1: Add import for getReviewsDTO**

Add to imports at top of file:

```tsx
import { getReviewsDTO } from '@/data/review-dto';
import { ReviewCard } from '@/components/shared/review-card';
```

- [ ] **Step 2: Fetch reviews in page component**

After the `getCourtDTO` call (line 37), add:

```tsx
const reviews = await getReviewsDTO(court.courtDbId);
```

- [ ] **Step 3: Pass reviews to ReviewCard**

The reviews section at line 157-166 is already uncommented. Verify it reads:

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

- [ ] **Step 4: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: No errors in the page file

---

### Task 6: Seed sample reviews

**Files:**
- None (SQL seed directly)

- [ ] **Step 1: Insert sample reviews via MySQL**

Use `mcp__mysql__create_record` or raw SQL to insert 2-3 reviews for an existing court. First find a court's numeric id:

```sql
SELECT id, uuid, name FROM court LIMIT 1;
```

Then insert reviews:

```sql
INSERT INTO review (uuid, courtId, userId, userName, rating, comment, createdAt)
VALUES
  (uuid(), 1, 'user-1', 'Juan Dela Cruz', 4.5, 'Great court! Clean and well-maintained.', now()),
  (uuid(), 1, 'user-2', 'Maria Santos', 5.0, 'Amazing experience. Will book again!', now());
```

- [ ] **Step 2: Verify reviews appear on court detail page**

Start dev server and navigate to the court detail page:

```bash
npm run dev
```

Navigate to `http://localhost:3000/courts/<uuid>` for the court you seeded.

---

## Self-Review Checklist

- [ ] Spec coverage: All spec sections have a task
- [ ] No placeholders (TBD, TODO, fill in later)
- [ ] Type consistency: `courtDbId` added to CourtDTO, used in page
- [ ] Corrected spec bug: `court.venueDbId` → `court.courtDbId`
- [ ] Migration run before data access (Prisma generate needed)
