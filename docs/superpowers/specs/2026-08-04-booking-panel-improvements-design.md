# Booking Panel Improvements Design

**Date:** 2026-08-04
**Status:** Approved

---

## Overview

Three targeted improvements to `booking-panel-client.tsx` and `app/(public)/courts/[id]/page.tsx`:
1. Extract hardcoded constants to `constants/booking.ts`
2. Remove duplicate client-side reference number generation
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

// Reference number generation
export const MAX_REFERENCE_RANDOM = 999999;
export const REFERENCE_PREFIX = 'CA';
```

### Files updated

| File | Change |
|---|---|
| `app/(public)/courts/[id]/page.tsx` | Remove `DAYS` array (lines 24-32); import from `constants/booking` |
| `components/shared/booking-panel-client.tsx` | Remove `CONVENIENCE_FEE_RATE`, `MAX_REFERENCE_RANDOM`, `REFERENCE_PREFIX` (lines 24-26); import from `constants/booking` |

---

## 2. Reference Number — Remove Client-Side Generation

**Problem:** `booking-panel-client.tsx:91-93` generates a reference number client-side using the same formula as the server, discarding the authoritative value returned by `bookCourt`.

**Server flow (already correct):**
- `booking-service.ts:182-186` generates `CA-${year}-${random}` and stores it in DB
- `createBookingForUser` returns `{ referenceNumber }` at line 201
- `booking-service.ts` is the source of truth

**Client fix — `booking-panel-client.tsx`:**
- Delete lines 91-93 (client-side `Math.random()` generation)
- Capture the server-returned value from `bookCourt`:
  ```typescript
  const result = await bookCourt({ ... });
  setReferenceNumber(result.referenceNumber);
  ```

**After fix:**
```
handleBook → bookCourt (server) → DB creates booking with ref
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
- Reference number format change — keeping `CA-YYYY-XXXXXX`
- DB table for reference number configuration

---

## Summary of Changes

| File | Action |
|---|---|
| `constants/booking.ts` | **Create** — DAYS, CONVENIENCE_FEE_RATE, MAX_REFERENCE_RANDOM, REFERENCE_PREFIX |
| `app/(public)/courts/[id]/page.tsx` | **Update** — use `DAYS` from constants |
| `components/shared/booking-panel-client.tsx` | **Update** — use constants from file; delete client-side ref gen; improve auth error toast |
| `actions/booking-actions.ts` | No changes |
