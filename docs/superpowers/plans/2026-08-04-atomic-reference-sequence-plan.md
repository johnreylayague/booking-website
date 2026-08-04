# Atomic Reference Sequence Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix race condition in reference number generation using `SELECT ... FOR UPDATE` for atomic sequence increment.

**Architecture:** New `ReferenceSequence` table holds year + last sequence number. Uses MySQL `SELECT ... FOR UPDATE` via Prisma `$queryRaw` within a transaction to atomically lock and increment the sequence.

**Tech Stack:** Next.js, TypeScript, Prisma, MySQL

---

## Global Constraints

- Use `$queryRaw` with tagged template literal for `SELECT ... FOR UPDATE`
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

Uses year + lastSeq with SELECT FOR UPDATE for race-condition-free
reference number generation.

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

  const referenceNumber = await prisma.$transaction(async (tx) => {
    // Lock the row for update — blocks other transactions until commit
    await tx.$queryRaw<{ lastSeq: BigInt }[]>(
      'SELECT lastSeq FROM reference_sequence WHERE year = ? FOR UPDATE',
      [year]
    );

    // Increment the counter
    await tx.$executeRaw(
      'INSERT INTO reference_sequence (year, lastSeq) VALUES (?, 1) ON DUPLICATE KEY UPDATE lastSeq = lastSeq + 1',
      [year, year]
    );

    // Read the updated value
    const [row] = await tx.$queryRaw<{ lastSeq: BigInt }[]>(
      'SELECT lastSeq FROM reference_sequence WHERE year = ?',
      [year]
    );

    const seq = row.lastSeq.toString().padStart(6, '0');
    return `CA-${year}-${seq}`;
  });

  return referenceNumber;
}
```

Note: The `INSERT ... ON DUPLICATE KEY UPDATE` handles the first booking of a year (creates the row if missing, increments if exists) atomically within the transaction.

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit data/reference-sequence-dto.ts 2>&1 | head -20
```

- [ ] **Step 3: Commit**

```bash
git add data/reference-sequence-dto.ts
git commit -m "feat(data): add getNextReferenceNumber with SELECT FOR UPDATE

Atomic reference number generation using MySQL row-level lock.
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
