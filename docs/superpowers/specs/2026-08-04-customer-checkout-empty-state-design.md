# Customer Checkout Empty State — Design

## Context

Customer navigating directly to `/customer/checkout` without going through the booking flow currently bounces silently to `/`. The auth gate passes correctly — the issue is purely UX: a direct URL visit with no `pendingBooking` in sessionStorage should show a helpful empty state instead of redirecting.

## Design

### What Changes
File: `app/(protected)/customer/checkout/page.tsx`

Replace the `router.push("/")` call with a user-friendly empty state.

### Empty State UI

A centered card shown when `sessionStorage.pendingBooking` is absent:

- **Icon**: Calendar or shopping-cart icon (Lucide `CalendarX` or similar)
- **Heading**: "No Booking in Progress"
- **Body text**: "You haven't selected a court and time yet. Browse available courts to start your booking."
- **CTA Button**: "Browse Courts" → navigates to `/courts`

### Page States

| State | Behavior |
|-------|----------|
| Loading | Spinner while parsing sessionStorage (existing) |
| No `pendingBooking` | Show empty state card |
| Has `pendingBooking` | Show payment form (existing) |

## Implementation

Single file change in `app/(protected)/customer/checkout/page.tsx`:
- Add empty state card UI with icon, heading, body, and CTA button
- Replace `router.push("/")` with state that renders the empty state
- Keep `pendingBooking` state working as-is

## No Backend Changes

No DB, auth, or API changes required.
