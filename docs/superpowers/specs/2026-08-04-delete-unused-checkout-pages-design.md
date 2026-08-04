# Delete Unused Checkout & Confirmation Pages — Design

## Goal

Remove two orphaned pages that are confirmed unused and unreachable.

## What Is Being Deleted

### 1. `app/(protected)/customer/checkout/page.tsx`

**Why it exists:** Was the destination after the old booking flow (`sessionStorage.setItem('pendingBooking', ...) + router.push('/checkout')`).

**Why it's dead:** The booking panel was later converted to a modal dialog. The modal never navigates to `/customer/checkout` — it stays on the courts page and shows a confirmation step inline. No link in the navbar, sidebar, or any component points to `/customer/checkout`. Nothing writes `pendingBooking` to sessionStorage.

**Current behavior:** Always renders the "No Booking in Progress" empty state (line 59 `if (!pendingBooking)` is always true).

### 2. `app/(protected)/customer/booking/confirmation/page.tsx`

**Why it exists:** Intended to show booking confirmation after payment.

**Why it's dead:** The checkout page pushes to `/booking/confirmation` — a path that does not exist. The actual page lives at `/customer/booking/confirmation`, but nothing links to it. The confirmation page requires a `ref` searchParam (`searchParams: { ref?: string }`) — the checkout page stores `referenceNumber` in sessionStorage, not as a URL parameter, so the page always hits `notFound()`.

## Changes

### Delete (2 files)

- `app/(protected)/customer/checkout/page.tsx`
- `app/(protected)/customer/booking/confirmation/page.tsx`

### Modify (1 file)

- `prisma/seed.ts` — remove the `/customer/checkout` entry from the `pages` seed data (line ~169). The `pages.customer.checkout` permission string in `lib/auth/permissions-seed.ts` can stay — it is not harmful and may be referenced by existing permission checks.

## Verification After Deletion

1. `npx tsc --noEmit` — no errors
2. `npm run lint` — no errors
3. Search codebase for `customer/checkout` and `booking/confirmation` — only comments/docs should remain
4. Manual: sign in as customer, try navigating to `/customer/checkout` directly — should 404
5. Manual: sign in as customer, try navigating to `/customer/booking/confirmation` directly — should 404

## Out of Scope

- Removing `pages.customer.checkout` / `PAGES_CUSTOMER_CHECKOUT` from permissions-seed (leave for now)
- Any changes to the booking modal or confirmation flow (already working)
