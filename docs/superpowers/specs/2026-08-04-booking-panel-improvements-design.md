# Booking Panel Improvements Design

**Date:** 2026-08-04
**Status:** Draft

---

## Overview

Three targeted improvements to `booking-panel-client.tsx` and `app/(public)/courts/[id]/page.tsx`:
1. Extract hardcoded constants to `constants/booking.ts`
2. Switch reference number to UUID (database as source of truth)
3. Show login prompt when Pay is clicked without a session

---

## 1. Constants File — `constants/booking.ts`

**New file.** All hardcoded values migrated from two source files.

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

// Booking fee structure
export const CONVENIENCE_FEE_RATE = 0.05;
```

### Files updated

| File | Change |
|---|---|
| `app/(public)/courts/[id]/page.tsx` | Remove `DAYS` array (lines 24-32); import from `constants/booking` |
| `components/shared/booking-panel-client.tsx` | Remove `CONVENIENCE_FEE_RATE` (line 24); import from `constants/booking` |

---

## 2. Reference Number — Switch to UUID

**Problem:** `booking-panel-client.tsx:91-93` generates a reference number client-side using `CA-${year}-${random}`, discarding the server-generated value. The server `booking-service.ts:182-186` also uses a hardcoded format.

**Decision:** Use UUID as the reference number format. Database is the source of truth — no hardcoded format in code.

**Server changes — `booking-service.ts`:**
- Delete `MAX_REFERENCE_RANDOM` and `REFERENCE_PREFIX` (lines 183-186 currently)
- Generate reference using `crypto.randomUUID()`:
  ```typescript
  const referenceNumber = crypto.randomUUID();
  ```

**Schema change — `prisma/schema.prisma`:**
- The `Booking` model's `referenceNumber` field already uses `String @unique` — no schema change needed
- Reference is generated at runtime via `crypto.randomUUID()`

**Client changes — `booking-panel-client.tsx`:**
- Delete lines 24-26 (`MAX_REFERENCE_RANDOM`, `REFERENCE_PREFIX`)
- Delete lines 91-93 (client-side reference number generation)
- Capture the server-returned value:
  ```typescript
  const result = await bookCourt({ ... });
  setReferenceNumber(result.referenceNumber);
  ```

**After fix:**
```
handleBook → bookCourt (server) → DB creates booking with crypto.randomUUID() ref
           ← returns { referenceNumber }
setReferenceNumber(result.referenceNumber)
```

---

## 3. Pay Button — Login Required Error

**Server change — `booking-service.ts`:**
- Import `UnauthorizedError` from `@/lib/errors`
- Change `throw new Error('Unauthorized')` to `throw new UnauthorizedError()`

**Client change — `booking-panel-client.tsx` — `handleBook`:**
- Import `UnauthorizedError` from `@/lib/errors`:
  ```typescript
  import { UnauthorizedError } from '@/lib/errors';
  ```
- Catch and re-throw non-Unauthorized errors; handle auth case explicitly:
  ```typescript
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      toast.error('Please log in to book a court.', {
        description: 'You need an account to complete bookings.',
      });
    } else {
      toast.error('Booking failed. Please try again.');
    }
  }
  ```

---

## Out of Scope

- `revalidatePath('/bookings')` — already being fixed separately

---

## Summary of Changes

| File | Action |
|---|---|
| `constants/booking.ts` | **Create** — DAYS, CONVENIENCE_FEE_RATE |
| `app/(public)/courts/[id]/page.tsx` | **Update** — use `DAYS` from constants |
| `components/shared/booking-panel-client.tsx` | **Update** — use constants from file; delete client-side ref gen; catch `UnauthorizedError` for auth toast |
| `services/booking-service.ts` | **Update** — use `crypto.randomUUID()` for reference; throw `UnauthorizedError` instead of plain `Error` |
| `prisma/schema.prisma` | No changes (already supports UUID-length string) |
| `lib/errors.ts` | No changes (already has `UnauthorizedError`) |
| `actions/booking-actions.ts` | No changes |
