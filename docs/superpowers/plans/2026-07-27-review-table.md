# Review Table Implementation Plan

**Goal:** Add a `Review` model to Prisma schema and create the database migration.

**Architecture:** A `Review` belongs to a `Court` (many-to-one). The `Court` model already has `reviewCount` — the new table stores individual reviews. The `userName` is stored denormalized on the review for fast reads without joining to `Profile`.

---

## Task 1: Add Review Model to Prisma Schema

**File:** `prisma/schema.prisma`

- [ ] **Step 1: Add Review model**

Insert after the `BlockedSlot` model (before the `@@map` lines at the end of the file):

```prisma
model Review {
  id        Int      @id @default(autoincrement())
  uuid      String   @unique @default(uuid())
  courtId   Int
  userId    String   @db.Text
  userName  String   @db.Text
  rating    Int
  comment   String   @db.Text
  createdAt DateTime @default(now())

  court Court @relation(fields: [courtId], references: [id], onDelete: Cascade)

  @@index([courtId])
  @@map("review")
}
```

- [ ] **Step 2: Add reverse relation to Court model**

Find the `Court` model fields and add `reviews Review[]` after `blockedSlots BlockedSlot[]`.

Example:
```prisma
  blockedSlots   BlockedSlot[]
  reviews        Review[]
```

---

## Task 2: Run Migration

Run: `npx prisma migrate dev --name add_review_table`

Expected: Migration created, SQL applied.

- [ ] **Step 3: Verify migration applied**

Run: `npx prisma migrate status`

Expected: No pending migrations.

- [ ] **Step 4: Generate client**

Run: `npx prisma generate`

Expected: `✓ Generated Prisma client`

---

## Verification

After migration, confirm:
1. `prisma/generated/prisma/client` has `Review` type
2. `Review` model exists in `prisma/schema.prisma` with `courtId` relation to `Court`
3. `Court` model has `reviews Review[]` field
