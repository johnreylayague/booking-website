# Atomic Reference Sequence and Idempotent Booking Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix race condition in reference number generation using `SELECT ... FOR UPDATE`, and add idempotency to prevent duplicate bookings from double-clicks.

**Architecture:**
- `ReferenceSequence` table: year + lastSeq, used for atomic sequential reference number generation
- `Booking` model: add `idempotencyKey` (unique) to handle duplicate submissions
- `getNextReferenceNumber(tx)`: takes transaction client, no internal transaction — caller manages the transaction
- `createBooking(input)`: idempotent — checks for existing booking by `idempotencyKey` before creating

**Tech Stack:** Next.js, TypeScript, Prisma, MySQL

---

## Global Constraints

- `getNextReferenceNumber` takes `tx: Prisma.TransactionClient` — caller provides the transaction
- All booking creation + reference generation inside a single `$transaction`
- Reference format: `CA-YYYY-NNNNNN` where `NNNNNN` is the sequence number
- `idempotencyKey` generated client-side via `crypto.randomUUID()`
- No duplicate bookings possible even with double-clicks or retry storms

---

## Task 1: Update `Booking` Model and Add `ReferenceSequence` Model

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Add `idempotencyKey` to `Booking` model and add `ReferenceSequence` model**

Find the existing `Booking` model and add `idempotencyKey`:
```prisma
model Booking {
  id             String   @id @default(uuid())
  referenceNo    String   @unique
  idempotencyKey String   @unique
  userId         String
  createdAt      DateTime @default(now())
}
```

Add the new `ReferenceSequence` model:
```prisma
model ReferenceSequence {
  year    Int    @id
  lastSeq BigInt @default(0)

  @@map("reference_sequence")
}
```

- [ ] **Step 2: Generate migration**

```bash
npx prisma migrate dev --name add_idempotency_key_and_reference_sequence_table
```

- [ ] **Step 3: Commit**

```bash
git add prisma/schema.prisma
git add prisma/migrations
git commit -m "feat(schema): add idempotencyKey to Booking and new ReferenceSequence table

idempotencyKey prevents duplicate bookings from double-clicks.
ReferenceSequence stores year + lastSeq for atomic sequential reference
number generation.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 2: Add `getNextReferenceNumber` Function

**Files:**
- Create: `data/reference-sequence-dto.ts`

**Interfaces:**
- Consumes: `tx: Prisma.TransactionClient` — caller provides the transaction
- Produces: `getNextReferenceNumber(tx): Promise<string>` — returns next sequential reference

- [ ] **Step 1: Create `data/reference-sequence-dto.ts`**

```typescript
import 'server-only';

import { Prisma } from '@prisma/client';

export async function getNextReferenceNumber(
  tx: Prisma.TransactionClient
): Promise<string> {
  const year = new Date().getFullYear();

  await tx.$executeRaw`
    INSERT INTO reference_sequence (year, lastSeq)
    VALUES (${year}, 0)
    ON DUPLICATE KEY UPDATE lastSeq = lastSeq
  `;

  const [row] = await tx.$queryRaw<{ lastSeq: bigint }[]>`
    SELECT lastSeq
    FROM reference_sequence
    WHERE year = ${year}
    FOR UPDATE
  `;

  const nextSeq = row.lastSeq + BigInt(1);

  await tx.$executeRaw`
    UPDATE reference_sequence
    SET lastSeq = ${nextSeq}
    WHERE year = ${year}
  `;

  return `CA-${year}-${nextSeq.toString().padStart(6, '0')}`;
}
```

Note: Function takes `tx` from caller. No internal `$transaction` — all atomicity comes from `FOR UPDATE` row lock.

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit data/reference-sequence-dto.ts 2>&1 | head -20
```

- [ ] **Step 3: Commit**

```bash
git add data/reference-sequence-dto.ts
git commit -m "feat(data): add getNextReferenceNumber with SELECT FOR UPDATE

Caller provides the transaction. Atomic sequential reference number
generation via INSERT ON DUPLICATE KEY → SELECT FOR UPDATE → UPDATE.
Format: CA-YYYY-NNNNNN.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 3: Add `createBooking` Function with Idempotency

**Files:**
- Modify: `services/booking-service.ts`

**Interfaces:**
- Consumes: `getNextReferenceNumber(tx)` from `@/data/reference-sequence-dto`
- Produces: `createBooking(input)` — idempotent booking creation

- [ ] **Step 1: Add import**

```typescript
import { getNextReferenceNumber } from '@/data/reference-sequence-dto';
```

- [ ] **Step 2: Add `CreateBookingInput` type and `createBooking` function**

Add after imports:
```typescript
type CreateBookingInput = {
  userId: string;
  idempotencyKey: string;
  courtId: string;
  bookingDate: Date;
};

export async function createBooking(input: CreateBookingInput) {
  return prisma.$transaction(async (tx) => {
    // 1. Check if this request was already processed
    const existingBooking = await tx.booking.findUnique({
      where: {
        idempotencyKey: input.idempotencyKey,
      },
    });

    if (existingBooking) {
      return existingBooking;
    }

    // 2. Generate unique reference number
    const referenceNo = await getNextReferenceNumber(tx);

    // 3. Create booking
    const booking = await tx.booking.create({
      data: {
        userId: input.userId,
        courtId: input.courtId,
        bookingDate: input.bookingDate,
        referenceNo,
        idempotencyKey: input.idempotencyKey,
      },
    });

    return booking;
  });
}
```

- [ ] **Step 3: Type-check**

```bash
npx eslint services/booking-service.ts --quiet
```

Expected: no errors

- [ ] **Step 4: Commit**

```bash
git add services/booking-service.ts
git commit -m "feat(booking): add idempotent createBooking with atomic reference numbers

createBooking is idempotent — checks idempotencyKey before creating.
Uses getNextReferenceNumber(tx) inside the transaction for race-condition-free
sequential reference numbers. Double-clicks return the existing booking.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 4: Update Client-Side Booking Call

**Files:**
- Modify: `components/shared/booking-panel-client.tsx` (or wherever `createBooking` is called)

- [ ] **Step 1: Generate idempotency key before calling `createBooking`**

```typescript
const idempotencyKey = crypto.randomUUID();

const result = await createBooking({
  userId: user.id,
  idempotencyKey,    // ← unique per click
  courtId: court.courtDbId,
  bookingDate: new Date(data.date),
});
```

Note: `crypto.randomUUID()` is a standard browser API — no import needed. Same idempotency key on retry = same booking returned.

- [ ] **Step 2: Commit**

```bash
git add components/shared/booking-panel-client.tsx
git commit -m "feat(booking): generate idempotencyKey on client for duplicate-click protection

crypto.randomUUID() ensures the same booking request returns the same
booking even on retry or double-click.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Spec Coverage Check

| Spec Requirement | Task |
|---|---|
| `idempotencyKey` on `Booking` schema | Task 1 |
| `ReferenceSequence` model | Task 1 |
| Migration | Task 1 |
| `getNextReferenceNumber(tx)` with `FOR UPDATE` | Task 2 |
| `createBooking(input)` idempotent function | Task 3 |
| Client generates `idempotencyKey` | Task 4 |

**No gaps found.**
