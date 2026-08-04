# Booking Panel Improvements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Three targeted improvements to the booking panel — constants extraction, UUID reference numbers, and proper auth error handling.

**Architecture:** Hardcoded values moved to a shared constants file. Reference number generation centralized on the server using `crypto.randomUUID()`. Client-side auth errors caught via `UnauthorizedError` instance check.

**Tech Stack:** Next.js (App Router), TypeScript, Prisma, Sonner toast

## Global Constraints

- Import `UnauthorizedError` from `@/lib/errors` — do not create new error classes
- Use `crypto.randomUUID()` for UUID generation — no external UUID library needed
- Do not run migrations — schema already supports UUID-length strings
- Follow existing project conventions in `docs/workflow/`

---

## Task 1: Create `constants/booking.ts`

**Files:**
- Create: `constants/booking.ts`

**Interfaces:**
- Produces: `DAYS`, `CONVENIENCE_FEE_RATE` exports

- [ ] **Step 1: Create `constants/booking.ts`**

```typescript
// Day-of-week labels for operating-hours display
export const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

// Booking fee structure (5%)
export const CONVENIENCE_FEE_RATE = 0.05;
```

- [ ] **Step 2: Commit**

```bash
git add constants/booking.ts
git commit -m "feat: add constants/booking.ts with DAYS and CONVENIENCE_FEE_RATE

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 2: Update `app/(public)/courts/[id]/page.tsx`

**Files:**
- Modify: `app/(public)/courts/[id]/page.tsx` (remove lines 24-32 `DAYS` array, add import)

**Interfaces:**
- Consumes: `DAYS` from `constants/booking`

- [ ] **Step 1: Add import at top of file**

After existing imports, add:
```typescript
import { DAYS } from '@/constants/booking';
```

- [ ] **Step 2: Remove the local DAYS array (lines 24-32)**

Delete:
```typescript
const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
```

- [ ] **Step 3: Commit**

```bash
git add "app/(public)/courts/[id]/page.tsx"
git commit -m "refactor(courts): import DAYS from constants/booking

Removes hardcoded DAYS array from court detail page.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 3: Update `components/shared/booking-panel-client.tsx`

**Files:**
- Modify: `components/shared/booking-panel-client.tsx`

**Interfaces:**
- Consumes: `CONVENIENCE_FEE_RATE` from `constants/booking`; `UnauthorizedError` from `@/lib/errors`
- Produces: Updated component with cleaner imports

- [ ] **Step 1: Add imports**

Add to existing import block:
```typescript
import { CONVENIENCE_FEE_RATE } from '@/constants/booking';
import { UnauthorizedError } from '@/lib/errors';
```

- [ ] **Step 2: Remove hardcoded constants (lines 24-26)**

Delete:
```typescript
const CONVENIENCE_FEE_RATE = 0.05;
const MAX_REFERENCE_RANDOM = 999999;
const REFERENCE_PREFIX = 'CA';
```

- [ ] **Step 3: Update `handleBook` — capture server-returned reference number, remove client-side generation**

Find the `handleBook` function and replace the try block:

```typescript
const handleBook = async () => {
  if (!selectedDate || !selectedSlot || !selectedPaymentMethod) return;
  setIsBooking(true);
  const endTime = getEndTime(selectedSlot.time);
  try {
    const result = await bookCourt({
      courtDbId: court.courtDbId,
      date: format(selectedDate, 'yyyy-MM-dd'),
      startTime: selectedSlot.time,
      endTime,
      subtotal,
      convenienceFee,
      total,
      paymentMethod: selectedPaymentMethod,
    });
    setReferenceNumber(result.referenceNumber);
    setStep('confirmation');
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      toast.error('Please log in to book a court.', {
        description: 'You need an account to complete bookings.',
      });
    } else {
      toast.error('Booking failed. Please try again.');
    }
  } finally {
    setIsBooking(false);
  }
};
```

**Key changes:**
- `const result = await bookCourt({ ... })` captures the return value
- `setReferenceNumber(result.referenceNumber)` uses the server-returned UUID
- Deleted lines 91-93 (the old `Math.random()` client-side generation)
- `error instanceof UnauthorizedError` check replaces string matching

- [ ] **Step 4: Commit**

```bash
git add components/shared/booking-panel-client.tsx
git commit -m "refactor(booking): extract CONVENIENCE_FEE_RATE to constants; use server-returned reference number; handle UnauthorizedError

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 4: Update `services/booking-service.ts`

**Files:**
- Modify: `services/booking-service.ts`

**Interfaces:**
- Consumes: `UnauthorizedError` from `@/lib/errors`; `crypto.randomUUID()`
- Produces: Updated `createBookingForUser` with UUID reference and proper error throw

- [ ] **Step 1: Add import**

Add to existing import block at top of file:
```typescript
import { UnauthorizedError } from '@/lib/errors';
```

- [ ] **Step 2: Update `createBookingForUser` — replace plain Error throw and hardcoded reference format**

Find the function and update the auth check and reference generation:

Replace:
```typescript
const user = await getSessionUserDTO();
if (!user) {
  throw new Error('Unauthorized');
}

const year = new Date().getFullYear();
const random = Math.floor(Math.random() * 999999)
  .toString()
  .padStart(6, '0');
const referenceNumber = `CA-${year}-${random}`;
```

With:
```typescript
const user = await getSessionUserDTO();
if (!user) {
  throw new UnauthorizedError();
}

const referenceNumber = crypto.randomUUID();
```

- [ ] **Step 3: Commit**

```bash
git add services/booking-service.ts
git commit -m "feat(booking): use crypto.randomUUID() for reference numbers; throw UnauthorizedError

Database is now the source of truth for reference numbers. Uses
UnauthorizedError class for consistent auth error handling.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Spec Coverage Check

| Spec Requirement | Task |
|---|---|
| `constants/booking.ts` with `DAYS`, `CONVENIENCE_FEE_RATE` | Task 1 |
| `app/(public)/courts/[id]/page.tsx` uses `DAYS` from constants | Task 2 |
| `booking-panel-client.tsx` uses `CONVENIENCE_FEE_RATE` from constants | Task 3 |
| Remove client-side reference number generation | Task 3 |
| Capture server-returned reference in client | Task 3 |
| Server uses `crypto.randomUUID()` | Task 4 |
| Server throws `UnauthorizedError` | Task 4 |
| Client catches `UnauthorizedError` with specific toast | Task 3 |

**No gaps found.**
