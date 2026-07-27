# Remove userName from Review Table — Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan inline. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Remove denormalized `userName` from Review, resolve name via JOIN to User table.

**Architecture:** Remove `userName` column from `Review` model. Update `getReviewsDTO` to include user and map `user.name` to `userName` in the DTO.

**Tech Stack:** Prisma ORM, MySQL, TypeScript

---

## File Map

| File | Action |
|------|--------|
| `prisma/schema.prisma` | Modify — remove `userName` field from Review |
| `data/review-dto.ts` | Modify — JOIN user, map `user.name` to `userName` |
| `prisma/seed.ts` | Modify — remove `userName` from review seed data |

---

## Tasks

### Task 1: Remove userName from Review model

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Remove userName field from Review model**

In `prisma/schema.prisma`, remove this line from the `Review` model:
```
userName  String   @db.Text
```

- [ ] **Step 2: Validate schema**

```bash
npx prisma validate
```

- [ ] **Step 3: Run migration**

```bash
npx prisma migrate dev --name remove_review_username
```

**Manual:** Run `npx tsc --noEmit` to check for TypeScript errors after migration.

---

### Task 2: Update getReviewsDTO to JOIN user

**Files:**
- Modify: `data/review-dto.ts`

- [ ] **Step 1: Update getReviewsDTO with JOIN**

Replace the current `data/review-dto.ts` with:

```typescript
import 'server-only';
import { prisma } from '@/lib/prisma';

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
    userName: r.user.name,
    rating: Number(r.rating),
    comment: r.comment,
    createdAt: r.createdAt.toISOString(),
  }));
}
```

**Manual:** Run `npx tsc --noEmit data/review-dto.ts` to verify no TypeScript errors.

---

### Task 3: Update seed data

**Files:**
- Modify: `prisma/seed.ts`

- [ ] **Step 1: Remove userName from review seed objects**

In `prisma/seed.ts`, remove `userName: '...'` from each review in the reviews array.

For example, change:
```typescript
{
  courtId: court1.id,
  userId: 'user-1',
  userName: 'Juan Dela Cruz',
  rating: 4.5,
  comment: '...',
}
```
to:
```typescript
{
  courtId: court1.id,
  userId: 'user-1',
  rating: 4.5,
  comment: '...',
}
```

**Manual:** Run `npx tsc --noEmit prisma/seed.ts` to verify no TypeScript errors.

---

## Self-Review

- [ ] All 3 spec sections have tasks
- [ ] No placeholders (TBD, TODO)
- [ ] `userName` mapped from `user.name` in DTO
- [ ] Migration removes column
- [ ] TypeScript check added per task
