# Remove Redundant Session Check from Customer Services

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Drop unreachable `UNAUTHORIZED` branches from `getCustomerDashboardData` and `getCustomerBookingsPageData`, and their corresponding unreachable page-level redirects — since `app/(protected)/layout.tsx` already gates session via `requirePageAccess`.

**Architecture:** The protected layout gate (`requirePageAccess`) runs before every `(protected)` page, returning `UNAUTHORIZED` and redirecting to login when the session is missing. Both customer services were redundantly re-checking the session with `getSessionUserDTO()`, and both page consumers had unreachable `UNAUTHORIZED` redirect branches.

**Tech Stack:** Next.js (App Router), TypeScript, Prisma

**Spec:** This plan addresses a specific redundancy identified during the `requirePageAccess → ServiceResult` refactor. No upstream spec document.

---

## Files Modified

| File | Responsibility |
|---|---|
| `services/customer-dashboard-service.ts` | Remove session check; function only returns `SUCCESS` or `UNEXPECTED` |
| `services/customer-booking-service.ts` | Remove session check; function only returns `SUCCESS` or `UNEXPECTED` |
| `app/(protected)/customer/page.tsx` | Remove unreachable `UNAUTHORIZED` redirect |
| `app/(protected)/customer/bookings/page.tsx` | Remove unreachable `UNAUTHORIZED` redirect |

---

## Task 1: Refactor `getCustomerDashboardData`

**Files:**
- Modify: `services/customer-dashboard-service.ts`

**Interfaces:**
- Consumes: `getSessionUserDTO` (removed), `findCustomerNextBooking`, `findCustomerPendingReviewCourts`
- Produces: `getCustomerDashboardData(): Promise<ServiceResult<NextBookingData>>` — but only ever returns `SUCCESS` or `UNEXPECTED`; `UNAUTHORIZED` branch is gone

- [ ] **Step 1: Remove `getSessionUserDTO` null-check**

Delete lines 23–30:
```ts
// REMOVE:
const userResult = await getSessionUserDTO();
if (!userResult) {
  return {
    type: ActionResult.UNAUTHORIZED,
    data: null,
    message: 'Please log in to view your dashboard.',
  };
}
```

- [ ] **Step 2: Update remaining references to `userResult`**

Replace `userResult.id` (line 36), `userResult?.name` (lines 43, 44) with `userResult.id` and `userResult.name` — the `?` is no longer needed since `userResult` is guaranteed non-null after removing the guard.

- [ ] **Step 3: Drop `getSessionUserDTO` import**

Remove from line 3:
```ts
// REMOVE:
import { getSessionUserDTO } from '@/data/auth';
```

- [ ] **Step 4: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: no new errors in this file

---

## Task 2: Refactor `getCustomerBookingsPageData`

**Files:**
- Modify: `services/customer-booking-service.ts`

**Interfaces:**
- Consumes: `getSessionUserDTO` (removed), `findCustomerBookings`
- Produces: `getCustomerBookingsPageData(): Promise<ServiceResult<CustomerBookingsPageData>>` — only `SUCCESS` or `UNEXPECTED`

- [ ] **Step 1: Remove `getSessionUserDTO` null-check**

Delete the block:
```ts
// REMOVE:
const userResult = await getSessionUserDTO();
if (!userResult) {
  return {
    type: ActionResult.UNAUTHORIZED,
    data: null,
    message: 'Please log in to view your bookings.',
  };
}
```

- [ ] **Step 2: Update remaining references to `userResult`**

Replace `userResult.id` with `userResult.id` (the `?` is already not present in the existing code — verify).

- [ ] **Step 3: Drop `getSessionUserDTO` import**

Remove from line 3:
```ts
// REMOVE:
import { getSessionUserDTO } from '@/data/auth';
```

- [ ] **Step 4: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: no new errors in this file

---

## Task 3: Clean up `app/(protected)/customer/page.tsx`

**Files:**
- Modify: `app/(protected)/customer/page.tsx`

- [ ] **Step 1: Remove unreachable `UNAUTHORIZED` redirect**

Delete lines 16–18:
```ts
// REMOVE:
if (result.type === ActionResult.UNAUTHORIZED) {
  redirect(FORBIDDEN_PATH);
}
```

The `UNEXPECTED` guard (lines 20–22) and the `!== SUCCESS` safety net (lines 24–26) stay.

- [ ] **Step 2: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: no new errors in this file

---

## Task 4: Clean up `app/(protected)/customer/bookings/page.tsx`

**Files:**
- Modify: `app/(protected)/customer/bookings/page.tsx`

- [ ] **Step 1: Remove unreachable `UNAUTHORIZED` redirect**

Delete lines 15–17:
```ts
// REMOVE:
if (result.type === ActionResult.UNAUTHORIZED) {
  redirect(FORBIDDEN_PATH);
}
```

The `UNEXPECTED` guard and the `!== SUCCESS` safety net stay.

- [ ] **Step 2: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: no new errors in this file

---

## Task 5: Final verification

- [ ] **Step 1: Full typecheck**

Run: `npx tsc --noEmit`
Expected: only pre-existing errors (login forms); zero new errors

- [ ] **Step 2: Commit**

```bash
git add services/customer-dashboard-service.ts services/customer-booking-service.ts "app/(protected)/customer/page.tsx" "app/(protected)/customer/bookings/page.tsx"
git commit -m "refactor(customer): drop redundant session checks from customer services

getSessionUserDTO check and UNAUTHORIZED branch were unreachable — (protected)/layout.tsx
already gates session via requirePageAccess before any page renders."
```

---

## Self-Review Checklist

- [ ] `UNAUTHORIZED` is removed from both services' return paths — confirmed by verifying `userResult` is only used for `id` and `name`, never returned as null
- [ ] `getSessionUserDTO` import removed from both services (if unused after edit)
- [ ] No `!` non-null assertions added anywhere
- [ ] Typecheck shows no new errors
- [ ] Both pages compile without the `UNAUTHORIZED` branch
