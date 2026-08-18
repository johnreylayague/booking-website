# Customer Bookings Page — Mirror Dashboard Pattern Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `app/(protected)/customer/bookings/page.tsx` and `customer-booking-service.ts` to mirror the `ActionResult` if-block pattern used in `app/(protected)/customer/page.tsx` and `customer-dashboard-service.ts`.

**Architecture:** The `bookings` page currently uses an older mixed pattern (`if (!('type' in result))` / `if (result.type !== ActionResult.SUCCESS)`). This plan updates both the service and page to use the same `ServiceResult<T>` discriminated union with `UNAUTHORIZED` redirect and `UNEXPECTED` throw pattern as the dashboard.

**Tech Stack:** Next.js App Router, TypeScript, Prisma, `ActionResult` utility types.

**Spec:** Internal pattern reference — `app/(protected)/customer/page.tsx` and `services/customer-dashboard-service.ts`.

---

## Global Constraints

- Service functions must return `ServiceResult<T>` with `SUCCESS`, `UNAUTHORIZED`, `UNEXPECTED` branches.
- Page components use `if (result.type === ActionResult.UNAUTHORIZED) redirect(...)` / `if (result.type === ActionResult.UNEXPECTED) throw new Error(...)` pattern.
- All data-layer logic stays in the data folder (`data/booking-dto.ts`, etc.).

---

## File Structure (after refactor)

```
app/(protected)/customer/
  bookings/
    page.tsx                        ← refactor: use same ActionResult if-block pattern
  _components/
    booking-card.tsx                ← unchanged
    bookings-client.tsx             ← unchanged

services/
  customer-booking-service.ts       ← refactor: return ServiceResult<CustomerBookingsPageData>
  customer-dashboard-service.ts      ← reference (already correct)
```

---

## Task 1: Refactor `customer-booking-service.ts` — call DTO directly, return `ServiceResult<CustomerBookingsPageData>`

**Files:**
- Modify: `services/customer-booking-service.ts:1-37`

**Interfaces:**
- Consumes: `getSessionUserDTO()` from `@/data/auth`; `findCustomerBookings(userId)` from `@/data/booking-dto`
- Produces: `getCustomerBookingsPageData()` returning `Promise<ServiceResult<CustomerBookingsPageData>>`

**Pattern:** Mirrors `getCustomerDashboardData` — session check via `getSessionUserDTO`, then direct DTO call. Does NOT go through `booking-service.ts`.

- [ ] **Step 1: Read the existing file**

```typescript
// Confirm current: it calls getCustomerBookings() from booking-service.ts — wrong layer
```

- [ ] **Step 2: Rewrite imports**

Replace:
```typescript
// OLD
import { getCustomerBookings } from '@/services/booking-service';
import type { RequirePermissionResult } from '@/services/permission-service';
```

With:
```typescript
// NEW
import { getSessionUserDTO } from '@/data/auth';
import { findCustomerBookings } from '@/data/booking-dto';
```

- [ ] **Step 3: Rewrite the function body to mirror dashboard pattern**

```typescript
export async function getCustomerBookingsPageData(): Promise<ServiceResult<CustomerBookingsPageData>> {
  try {
    const userResult = await getSessionUserDTO();
    if (!userResult) {
      return {
        type: ActionResult.UNAUTHORIZED,
        data: null,
        message: 'Please log in to view your bookings.',
      };
    }

    const allBookings = await findCustomerBookings(userResult.id);

    const upcoming = allBookings.filter((b) => b.status === BookingStatus.CONFIRMED);
    const past = allBookings.filter((b) => b.status === BookingStatus.COMPLETED);
    const cancelled = allBookings.filter(
      (b) => b.status === BookingStatus.CANCELLED || b.status === BookingStatus.REFUNDED
    );

    return {
      type: ActionResult.SUCCESS,
      data: { upcoming, past, cancelled },
      message: 'Bookings loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: error instanceof Error ? error.message : 'An unexpected error occurred.',
    };
  }
}
```

- [ ] **Step 4: Run lint**

```bash
npm run lint -- services/customer-booking-service.ts
```

- [ ] **Step 5: Commit**

```bash
git add services/customer-booking-service.ts
git commit -m "refactor(customer-booking): call DTO directly like dashboard"
```

---

## Task 2: Refactor `app/(protected)/customer/bookings/page.tsx` to use ActionResult if-block pattern

**Files:**
- Modify: `app/(protected)/customer/bookings/page.tsx:1-86`

**Interfaces:**
- Consumes: `getCustomerBookingsPageData()` returning `ServiceResult<CustomerBookingsPageData>`
- Produces: JSX page component

- [ ] **Step 1: Read the existing file**

Confirm current imports and structure.

- [ ] **Step 2: Update result handling to match dashboard pattern**

Replace the current mixed check:
```typescript
// OLD (lines 12-17)
if (!('type' in result)) {
  redirect(FORBIDDEN_PATH);
}
if (result.type !== ActionResult.SUCCESS) {
  redirect(FORBIDDEN_PATH);
}
```

With the dashboard pattern:
```typescript
// NEW
if (result.type === ActionResult.UNAUTHORIZED) {
  redirect(FORBIDDEN_PATH);
}

if (result.type === ActionResult.UNEXPECTED) {
  throw new Error(result.message);
}
```

- [ ] **Step 3: Update data unpacking**

Replace:
```typescript
// OLD (line 18)
const { upcoming, past, cancelled } = result as unknown as CustomerBookingsPageData;
```

With:
```typescript
// NEW
const { upcoming, past, cancelled } = result.data;
```

- [ ] **Step 4: Remove unused `loginRouteFor` import**

The `loginRouteFor` import on line 4 is unused after the refactor.

- [ ] **Step 5: Run lint**

```bash
npm run lint -- app/(protected)/customer/bookings/page.tsx
```

- [ ] **Step 6: Commit**

```bash
git add "app/(protected)/customer/bookings/page.tsx"
git commit -m "refactor(bookings page): mirror dashboard ActionResult if-block pattern"
```

---

## Verification

- [ ] **Step 1: Run TypeScript check**

```bash
npx tsc --noEmit
```

- [ ] **Step 2: Run Playwright tests** (if applicable)

```bash
npx playwright test --grep "bookings"
```

---

## Summary of Changes

| File | Change |
|---|---|
| `services/customer-booking-service.ts` | Return `ServiceResult<CustomerBookingsPageData>`; add `try/catch`; handle `UNAUTHORIZED`/`UNEXPECTED` from `getCustomerBookings()` |
| `app/(protected)/customer/bookings/page.tsx` | Use `if (type === UNAUTHORIZED) redirect` / `if (type === UNEXPECTED) throw` pattern; unpack `result.data` directly |
