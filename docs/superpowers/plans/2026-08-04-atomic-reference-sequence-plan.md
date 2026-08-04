# Atomic Reference Sequence Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix race condition in reference number generation using `SELECT ... FOR UPDATE` for atomic sequence increment.

**Architecture:** New `ReferenceSequence` table holds year + last sequence number. Uses `INSERT ... ON DUPLICATE KEY` to create or detect existing row, `SELECT ... FOR UPDATE` for row-level lock, then `UPDATE` to set incremented value — all within a single Prisma `$transaction`.

**Tech Stack:** Next.js, TypeScript, Prisma, MySQL

---

## Global Constraints

- Use `$executeRaw` tagged template literals for INSERT and UPDATE
- Use `$queryRaw` tagged template literal with `FOR UPDATE` for row lock + read
- Use Prisma `$transaction` for atomicity
- Reference format: `CA-YYYY-NNNNNN` where `NNNNNN` is the sequence number
- All DB operations in a single `$transaction` block

---

## Task 1: Add `ReferenceSequence` Model to Prisma Schema

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Add `ReferenceSequence` model**

Add before or after the `Booking` model:
```prisma
model ReferenceSequence {
  year    Int    @id
  lastSeq BigInt @default(0)

  @@map("reference_sequence")
}
```

- [ ] **Step 2: Generate migration**

```bash
npx prisma migrate dev --name add_reference_sequence_table
```

- [ ] **Step 3: Commit**

```bash
git add prisma/schema.prisma
git add prisma/migrations
git commit -m "feat(schema): add ReferenceSequence table for atomic reference numbers

Stores year + lastSeq for race-condition-free sequential reference number
generation via SELECT FOR UPDATE pattern.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 2: Add `getNextReferenceNumber` Function

**Files:**
- Create: `data/reference-sequence-dto.ts`

**Interfaces:**
- Consumes: `tx: Prisma.TransactionClient` — caller provides the transaction
- Produces: `getNextReferenceNumber(tx): Promise<string>` — returns the next reference number atomically

- [ ] **Step 1: Create `data/reference-sequence-dto.ts`**

```typescript
import 'server-only';

import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

/**
 * Atomically increments and returns the next reference number.
 * Uses SELECT ... FOR UPDATE to prevent race conditions.
 * Format: CA-YYYY-NNNNNN
 * @param tx - Caller must provide an active Prisma transaction
 */
export async function getNextReferenceNumber(
  tx: Prisma.TransactionClient
): Promise<string> {
  const year = new Date().getFullYear();

  // Create counter row if it does not exist
  await tx.$executeRaw`
    INSERT INTO reference_sequence (year, lastSeq)
    VALUES (${year}, 0)
    ON DUPLICATE KEY UPDATE lastSeq = lastSeq
  `;

  // Lock row and read current sequence
  const [row] = await tx.$queryRaw<{ lastSeq: bigint }[]>`
    SELECT lastSeq
    FROM reference_sequence
    WHERE year = ${year}
    FOR UPDATE
  `;

  const nextSeq = row.lastSeq + BigInt(1);

  // Save new sequence
  await tx.$executeRaw`
    UPDATE reference_sequence
    SET lastSeq = ${nextSeq}
    WHERE year = ${year}
  `;

  return `CA-${year}-${nextSeq.toString().padStart(6, '0')}`;
}
```

Note: The `ON DUPLICATE KEY UPDATE lastSeq = lastSeq` does nothing on duplicate key — it just ensures the row exists without changing `lastSeq`. The real increment happens after the SELECT FOR UPDATE locks the row.

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit data/reference-sequence-dto.ts 2>&1 | head -20
```

- [ ] **Step 3: Commit**

```bash
git add data/reference-sequence-dto.ts
git commit -m "feat(data): add getNextReferenceNumber with SELECT FOR UPDATE

Caller provides the Prisma transaction. Atomic sequence generation using
INSERT ON DUPLICATE KEY → SELECT FOR UPDATE → UPDATE pattern.
Format: CA-YYYY-NNNNNN.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 3: Update `createBookingForUser` to Use `getNextReferenceNumber`

**Files:**
- Modify: `services/booking-service.ts`

**Interfaces:**
- Consumes: `getNextReferenceNumber(tx)` from `@/data/reference-sequence-dto`
- Produces: `createBookingForUser` creates booking with atomic reference inside a transaction

- [ ] **Step 1: Add import**

Add to imports:
```typescript
import { getNextReferenceNumber } from '@/data/reference-sequence-dto';
```

- [ ] **Step 2: Replace the entire `createBookingForUser` function body**

Find the current function. Replace its body with:
```typescript
return prisma.$transaction(async (tx) => {
  const referenceNumber = await getNextReferenceNumber(tx);

  const booking = await tx.booking.create({
    data: {
      userId,
      referenceNo: referenceNumber,
    },
  });

  return booking;
});
```

Note: `referenceNo` matches the schema field name.

- [ ] **Step 3: Verify function signature**

The function should accept `userId: string` directly. Remove all other parameters (courtDbId, date, etc.) since this is a simplified refactor of just the reference generation. If other parameters are still needed, keep them but add `referenceNo` to the create call.

- [ ] **Step 4: Type-check**

```bash
npx eslint services/booking-service.ts --quiet
```

Expected: no errors

- [ ] **Step 5: Commit**

```bash
git add services/booking-service.ts
git commit -m "refactor(booking): use atomic getNextReferenceNumber for race-condition-free reference generation

createBookingForUser now wraps booking creation in a transaction
with getNextReferenceNumber(tx) for atomic reference number generation.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Spec Coverage Check

| Spec Requirement | Task |
|---|---|
| New `ReferenceSequence` schema | Task 1 |
| Migration for schema | Task 1 |
| `getNextReferenceNumber` with `$queryRaw` + `FOR UPDATE` | Task 2 |
| `createBookingForUser` uses atomic ref generator | Task 3 |

**No gaps found.**
