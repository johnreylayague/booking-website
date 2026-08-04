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

**Current behavior:** `createBookingForUser` throws `"Unauthorized"` when no session → client shows generic `toast.error('Booking failed. Please try again.')`

**Fix in `booking-panel-client.tsx` — `handleBook`:**
```typescript
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('Unauthorized') || message.includes('unauthenticated')) {
    toast.error('Please log in to book a court.', {
      description: 'You need an account to complete bookings.',
    });
  } else {
    toast.error('Booking failed. Please try again.');
  }
}
```

No server change needed.

---

## Out of Scope

- `revalidatePath('/bookings')` — already being fixed separately

---

## Summary of Changes

| File | Action |
|---|---|
| `constants/booking.ts` | **Create** — DAYS, CONVENIENCE_FEE_RATE |
| `app/(public)/courts/[id]/page.tsx` | **Update** — use `DAYS` from constants |
| `components/shared/booking-panel-client.tsx` | **Update** — use constants from file; delete client-side ref gen and hardcoded ref constants; improve auth error toast |
| `services/booking-service.ts` | **Update** — use `crypto.randomUUID()` instead of hardcoded format |
| `prisma/schema.prisma` | No changes (already supports UUID-length string) |
| `actions/booking-actions.ts` | No changes |
