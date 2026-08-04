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

- [ ] **Step 1: Add `idempotencyKey` to existing `Booking` model**

Find the existing `Booking` model (around line 327). Add `idempotencyKey` field:
```prisma
model Booking {
  id              String         @id @default(uuid())
  referenceNumber String         @unique
  idempotencyKey  String?        @unique   // ← ADD THIS (optional for legacy rows)
  userId          String
  courtId         Int
  date            DateTime       @db.Date
  startTime       DateTime       @db.Time
  endTime         DateTime       @db.Time
  duration        Int            @default(1)
  subtotal        Decimal        @db.Decimal(12, 2)
  convenienceFee  Decimal        @db.Decimal(12, 2)
  total           Decimal        @db.Decimal(12, 2)
  status          BookingStatus  @default(CONFIRMED)
  paymentMethod   PaymentMethod?
  createdAt       DateTime       @default(now())

  court Court @relation(fields: [courtId], references: [id])
  user  User  @relation(fields: [userId], references: [id])

  @@index([courtId, date])
  @@map("booking")
}
```

Note: `idempotencyKey` is optional (`String?`) because existing rows in the database do not have this column. New bookings will always provide a value.

- [ ] **Step 2: Add `ReferenceSequence` model**

Add after the `Booking` model:
```prisma
model ReferenceSequence {
  year    Int    @id
  lastSeq BigInt @default(0)

  @@map("reference_sequence")
}
```

- [ ] **Step 3: Generate migration (non-interactive environment)**

Since `prisma migrate dev` requires interactivity, create the migration manually:

```bash
mkdir -p prisma/migrations/20260804000000_add_idempotency_key_and_reference_sequence_table
```

Create `prisma/migrations/20260804000000_add_idempotency_key_and_reference_sequence_table/migration.sql`:
```sql
-- Create reference_sequence table
CREATE TABLE IF NOT EXISTS `reference_sequence` (
  `year` INT NOT NULL,
  `lastSeq` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`year`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add idempotencyKey to booking (nullable for legacy rows)
ALTER TABLE `booking` ADD COLUMN `idempotencyKey` VARCHAR(191) NULL;
CREATE UNIQUE INDEX `booking_idempotencyKey_key` ON `booking`(`idempotencyKey`);
```

Apply migration directly to database:
```bash
mysql -h localhost -P 3310 -u root -p court_booking < prisma/migrations/20260804000000_add_idempotency_key_and_reference_sequence_table/migration.sql
```

- [ ] **Step 4: Generate Prisma client**

```bash
npx prisma generate
```

- [ ] **Step 5: Commit**

```bash
git add prisma/schema.prisma
git add prisma/migrations
git commit -m "feat(schema): add idempotencyKey to Booking and new ReferenceSequence table

idempotencyKey prevents duplicate bookings from double-clicks.
ReferenceSequence stores year + lastSeq for atomic sequential reference
number generation. Migration applied manually due to non-interactive
environment and existing rows in booking table.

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

## Task 3: Update `createBookingForUser` with Idempotency

**Files:**
- Modify: `services/booking-service.ts`

**Interfaces:**
- Consumes: `getNextReferenceNumber(tx)` from `@/data/reference-sequence-dto`
- Produces: `createBookingForUser` now idempotent — checks `idempotencyKey` first

- [ ] **Step 1: Add import**

```typescript
import { getNextReferenceNumber } from '@/data/reference-sequence-dto';
```

- [ ] **Step 2: Add `CreateBookingInput` type and `createBooking` function**

Add after imports:
```typescript
import { PaymentMethod } from '@/prisma/generated/prisma/enums';

type CreateBookingInput = {
  userId: string;
  idempotencyKey: string;
  courtId: number;
  date: Date;
  startTime: Date;
  endTime: Date;
  subtotal: number;
  convenienceFee: number;
  total: number;
  paymentMethod: PaymentMethod;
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
    const referenceNumber = await getNextReferenceNumber(tx);

    // 3. Create booking — outer try/catch handles the race where two
    // simultaneous requests both pass the findUnique check and both try
    // to create. If our insert hits the idempotencyKey unique constraint,
    // Prisma throws P2002 and we return the existing booking.
    try {
      const booking = await tx.booking.create({
        data: {
          userId: input.userId,
          courtId: input.courtId,
          date: input.date,
          startTime: input.startTime,
          endTime: input.endTime,
          subtotal: input.subtotal,
          convenienceFee: input.convenienceFee,
          total: input.total,
          paymentMethod: input.paymentMethod,
          referenceNumber,
          idempotencyKey: input.idempotencyKey,
        },
      });

      return booking;
    } catch (error) {
      // P2002 = unique constraint violation on idempotencyKey
      if (
        error instanceof Error &&
        error.message.includes('P2002')
      ) {
        const conflictBooking = await tx.booking.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
        });
        return conflictBooking;
      }
      throw error;
    }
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
git commit -m "refactor(booking): make createBookingForUser idempotent with atomic reference numbers

Checks idempotencyKey before creating. Uses getNextReferenceNumber(tx)
inside the transaction for race-condition-free sequential reference
numbers. Double-clicks return the existing booking.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 4: Update `booking-actions.ts` and Client to Pass Idempotency Key

**Files:**
- Modify: `actions/booking-actions.ts`
- Modify: `components/shared/booking-panel-client.tsx`

- [ ] **Step 1: Update `booking-actions.ts` — pass idempotency key through to service**

```typescript
export async function bookCourt(data: {
  courtDbId: number;
  date: string;
  startTime: string;
  endTime: string;
  subtotal: number;
  convenienceFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  idempotencyKey: string;
}) {
  const booking = await createBooking({ ... });
  revalidatePath('/bookings');
  return booking;
}
```

- [ ] **Step 2: Update `booking-panel-client.tsx` — use `useRef` for stable idempotency key**

In the `BookingPanelClient` component, add a ref to store the idempotency key:
```typescript
const idempotencyKeyRef = useRef<string | null>(null);

// Inside handleBook:
const handleBook = async () => {
  // ...
  if (!idempotencyKeyRef.current) {
    idempotencyKeyRef.current = crypto.randomUUID();
  }
  const result = await bookCourt({
    // ...existing fields
    idempotencyKey: idempotencyKeyRef.current,
  });
  // Reset after success so the next new booking gets a fresh key
  idempotencyKeyRef.current = null;
  // ...
};
```

Note: `useRef` preserves the same UUID across re-renders. If the booking fails and retries, it uses the same key → idempotent. After a successful booking, `idempotencyKeyRef.current = null` forces a new key for the next booking, preventing the stale key from returning a wrong booking on subsequent requests.

- [ ] **Step 3: Type-check**

```bash
npx eslint actions/booking-actions.ts components/shared/booking-panel-client.tsx --quiet
```

Expected: no errors

- [ ] **Step 4: Commit**

```bash
git add actions/booking-actions.ts components/shared/booking-panel-client.tsx
git commit -m "feat(booking): pass idempotencyKey from client through to createBooking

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
