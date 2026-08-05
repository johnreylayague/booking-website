# Checkout Page

**URL:** `/checkout`

**Purpose:** Complete a court booking (payment).

**Auth:** Requires customer login with a pending booking in session.

## Behavior

| State | Behavior |
|-------|----------|
| Not logged in | Redirects to `/auth/customer?callbackUrl=/checkout` |
| Logged in, no pending booking | Redirects to `/` or `/courts/[id]` |
| Logged in, with pending booking | Shows checkout form |

## Available Actions

1. **Select payment method** — GCash, Maya, Card
2. **Submit payment** — complete booking
3. **Cancel** — cancel and return to court detail

## Navigation

- **From:** Court detail page (`/courts/[id]`) after selecting date+time and clicking Book Now
- **Success:** Redirects to `/customer/bookings`
- **Cancel:** Return to court detail

## Expected

- Redirect to login if not authenticated
- Redirect to home if no pending booking
- Checkout form with payment options if booking pending
- Success redirects to bookings page

## Validation Checklist

- [ ] Unauthenticated redirect to login
- [ ] No pending booking redirect
- [ ] Checkout form visible with payment options
- [ ] Successful payment redirects to bookings
- [ ] No console errors
