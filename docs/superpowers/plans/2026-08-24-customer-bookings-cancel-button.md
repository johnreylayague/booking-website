# Customer Bookings — Cancel Button on List Page

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Surface the existing `CancelBookingButton` on each upcoming booking rendered by `/customer/bookings`.

**Architecture:** Reuse `CancelBookingButton` (already exists at `app/(protected)/customer/_components/cancel-booking-button.tsx`). Eligibility is a single check — `status === CONFIRMED`. The service-layer rule (startTime > now) is already enforced server-side in `cancelBookingForUser`, so the client doesn't need to compute it. The `cancelBooking` server action already calls `revalidatePath(ROUTES.CUSTOMER_BOOKINGS)`, so the page re-renders with fresh data after a successful cancel — no extra refresh wiring needed.

**Tech Stack:** Next.js 16, React, shadcn/ui, react-hook-form, Zod.

**Spec:** N/A — small follow-on to the existing cancel flow.

## Global Constraints

- Eligibility rule from `services/booking-service.ts` (`cancelBookingForUser`): a booking can only be cancelled when `status === CONFIRMED && startTime > now`. The startTime check lives in the service — client only checks status.
- Server action `cancelBooking` (`actions/booking-actions.ts:107`) already revalidates `/customer/bookings` on success. No client-side `router.refresh()` needed.
- Follow the existing component convention: `BookingCard` is a server component (no `'use client'`); `CancelBookingButton` is a client component (`'use client'` at top). The boundary is auto-handled by Next.js when one component imports the other.
- Match the styling of `NextBookingCard` (`app/(protected)/customer/_components/next-booking-card.tsx:80-85`) where it conditionally renders `CancelBookingButton` next to the total.
- `BookingCard` is **not** marked `'use client'`. Keep it that way. The child `CancelBookingButton` opts into the client boundary.

---

## File Structure

| File                                                             | Change | Responsibility                                                              |
| ---------------------------------------------------------------- | ------ | --------------------------------------------------------------------------- |
| `app/(protected)/customer/bookings/_components/booking-card.tsx` | Modify | Render `CancelBookingButton` for CONFIRMED bookings next to the "Total" row |
| _(no new files)_                                                 | —      | Reuse everything else                                                       |

The change is contained to a single component because the page (`bookings/page.tsx`) already splits `upcoming` / `past` / `cancelled` at the data layer (`findCustomerBookings` in `data/booking-dto.ts:393`) and the Upcoming tab already iterates `<BookingCard>` over `upcoming.map(...)`. Wiring happens inside `BookingCard`.

---

### Task 1: Render CancelBookingButton on CONFIRMED bookings

**Files:**

- Modify: `app/(protected)/customer/bookings/_components/booking-card.tsx`

**Interfaces:**

- Consumes: `CustomerBookingDTO.booking` (already passed via props). `booking.status` is `BookingStatus` enum; `booking.referenceNumber` and `booking.courtName` feed `CancelBookingButton`.
- Produces: A `BookingCard` that shows a "Cancel" trigger next to "Total" for `status === CONFIRMED` bookings.

**Why this task shape:** The page (`bookings/page.tsx`) already iterates `upcoming.map((booking) => <BookingCard ... />)` without any new props. No page-level changes needed. Eligibility logic and trigger placement live entirely inside `BookingCard`, matching `NextBookingCard`'s pattern.

- [ ] **Step 1: Add the import**

In `app/(protected)/customer/bookings/_components/booking-card.tsx`, add the two missing imports near the top with the others:

```ts
import { CancelBookingButton } from '@/app/(protected)/customer/_components/cancel-booking-button';
```

(`BookingStatus` is already imported on line 8. `CancelBookingButton` is not.)

The `NextBookingCard` precedent imports it as:

```ts
import { CancelBookingButton } from './cancel-booking-button';
```

That relative path works inside `customer/_components/`, but `booking-card.tsx` lives at `customer/bookings/_components/` — one folder deeper. Use the absolute `@/app/(protected)/customer/_components/cancel-booking-button` path so it resolves correctly. (Next.js' `@/` alias points at the project root.)

- [ ] **Step 2: Add eligibility check**

After the `handleLeaveReviewClick` arrow function (around line 21-23 of the existing file), add the eligibility flag:

```ts
const canCancel = booking.status === BookingStatus.CONFIRMED;
```

Server-side `cancelBookingForUser` enforces `startTime > now` separately, so the client only needs the status check. This matches `NextBookingCard.tsx:80`.

- [ ] **Step 3: Render CancelBookingButton next to Total**

Replace the entire `<div className="mt-4 flex items-center justify-between">` block (currently lines 66-86) with:

```tsx
<div className="mt-4 flex items-center justify-between">
  <div>
    <p className="text-xs text-muted-foreground">Reference</p>
    <p className="font-mono text-sm">{booking.referenceNumber}</p>
  </div>
  <div className="flex items-center gap-2">
    {canReview && (
      <Button variant="outline" size="sm" onClick={handleLeaveReviewClick}>
        Leave review
      </Button>
    )}
    {canCancel && (
      <CancelBookingButton
        referenceNumber={booking.referenceNumber}
        courtName={booking.courtName}
      />
    )}
    <div className="text-right">
      <p className="text-xs text-muted-foreground">Total</p>
      <p className="font-semibold">₱{formatPeso(booking.total)}</p>
    </div>
  </div>
</div>
```

This keeps "Leave review" and "Cancel" mutually exclusive in practice (`canReview` only fires for `COMPLETED` bookings whose `endTime` has passed; `canCancel` only fires for `CONFIRMED` bookings). The two flags never both render true.

Note: `CancelBookingButton` is a client component that opens an `AlertDialog` and calls the `cancelBooking` server action — that action already calls `revalidatePath(ROUTES.CUSTOMER_BOOKINGS)`, so the page re-renders without the cancelled booking automatically. No `router.refresh()` or `onCancelled` callback needed.

- [ ] **Step 4: Run typecheck**

Run: `npx tsc --noEmit`

Expected: exit 0, no output.

(BookingCard stays a server component; the new child `CancelBookingButton` opts into the client boundary. Next.js handles the boundary automatically — no `'use client'` directive needed in `BookingCard`.)

- [ ] **Step 5: Run lint on the changed file**

Run: `npm run lint 2>&1 | grep "booking-card"`

Expected: no output. The file should pass without warnings. (Pre-existing lint errors in other files are out of scope.)

- [ ] **Step 6: Visual check (manual)**

1. Start the dev server: `npm run dev`
2. Log in as a customer with at least one upcoming CONFIRMED booking
3. Navigate to `http://localhost:3000/customer/bookings`
4. Confirm the **Upcoming** tab is the default (line 21 of `bookings/page.tsx`: `<Tabs defaultValue="upcoming" ...>`)
5. Confirm a "Cancel" button appears next to each upcoming booking's total
6. Click it → AlertDialog opens → confirm → success toast → card disappears from Upcoming tab

- [ ] **Step 7: Commit**

```bash
git add app/\(protected\)/customer/bookings/_components/booking-card.tsx
git commit -m "feat(customer-bookings): show cancel button on upcoming bookings"
```
