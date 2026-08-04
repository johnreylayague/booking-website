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

Table stores year + lastSeq for race-condition-free reference number
generation via INSERT ON DUPLICATE KEY UPDATE.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 2: Add `getNextReferenceNumber` Function

**Files:**
- Create: `data/reference-sequence-dto.ts`

**Interfaces:**
- Produces: `getNextReferenceNumber(): Promise<string>` — returns the next reference number atomically

- [ ] **Step 1: Create `data/reference-sequence-dto.ts`**

```typescript
import 'server-only';

import { prisma } from '@/lib/prisma';

/**
 * Atomically increments and returns the next reference number.
 * Uses SELECT ... FOR UPDATE to prevent race conditions.
 * Format: CA-YYYY-NNNNNN
 */
export async function getNextReferenceNumber(): Promise<string> {
  const year = new Date().getFullYear();

  return prisma.$transaction(async (tx) => {
    // Try to insert new row; if year already exists, INSERT fails (duplicate key)
    await tx.$executeRaw`
      INSERT INTO reference_sequence (year, lastSeq)
      VALUES (${year}, 0)
      ON DUPLICATE KEY UPDATE year = ${year}
    `;

    // Lock the row and read current value — FOR UPDATE blocks other
    // transactions until we commit
    const [row] = await tx.$queryRaw<{ lastSeq: bigint }[]>`
      SELECT lastSeq
      FROM reference_sequence
      WHERE year = ${year}
      FOR UPDATE
    `;

    // Increment and write back
    const nextSeq = row.lastSeq + BigInt(1);

    await tx.$executeRaw`
      UPDATE reference_sequence
      SET lastSeq = ${nextSeq}
      WHERE year = ${year}
    `;

    return `CA-${year}-${nextSeq.toString().padStart(6, '0')}`;
  });
}
```

Note: The flow is INSERT (or fail) → SELECT FOR UPDATE (lock + read) → UPDATE. If INSERT succeeds (first booking of year), row is created at lastSeq=0, then SELECT reads 0, UPDATE sets to 1. If INSERT fails (duplicate key), SELECT FOR UPDATE waits for any in-flight transaction, then reads the committed value and increments. No two transactions can read the same lastSeq — the FOR UPDATE lock ensures sequential access.

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit data/reference-sequence-dto.ts 2>&1 | head -20
```

- [ ] **Step 3: Commit**

```bash
git add data/reference-sequence-dto.ts
git commit -m "feat(data): add getNextReferenceNumber with atomic INSERT ON DUPLICATE KEY UPDATE

Atomic reference number generation using MySQL INSERT ON DUPLICATE KEY
UPDATE within a transaction. No row-locking race conditions.
Format: CA-YYYY-NNNNNN.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 3: Update `createBookingForUser` to Use `getNextReferenceNumber`

**Files:**
- Modify: `services/booking-service.ts`

**Interfaces:**
- Consumes: `getNextReferenceNumber` from `@/data/reference-sequence-dto`
- Produces: `createBookingForUser` uses atomic reference generator

- [ ] **Step 1: Add import**

Add to imports:
```typescript
import { getNextReferenceNumber } from '@/data/reference-sequence-dto';
```

- [ ] **Step 2: Replace reference generation in `createBookingForUser`**

Find:
```typescript
const year = new Date().getFullYear();
const totalBookings = await countBookingsInRange({});
const sequence = (totalBookings + 1).toString().padStart(6, '0');
const referenceNumber = `CA-${year}-${sequence}`;
```

Replace with:
```typescript
const referenceNumber = await getNextReferenceNumber();
```

- [ ] **Step 3: Remove unused imports**

`countBookingsInRange` is no longer needed in `booking-service.ts` for reference generation. Check if it's used elsewhere in the file first — if not, remove from the import.

- [ ] **Step 4: Type-check**

```bash
npx eslint services/booking-service.ts --quiet
```

Expected: no errors

- [ ] **Step 5: Commit**

```bash
git add services/booking-service.ts
git commit -m "refactor(booking): use atomic getNextReferenceNumber for race-condition-free reference generation

Replaces sequential count + padStart with SELECT FOR UPDATE approach.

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
