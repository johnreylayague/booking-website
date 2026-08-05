# Customer Bookings

**URL:** `/customer/bookings`

**Purpose:** Customer views their bookings.

**Auth:** Requires customer login. Unauthenticated access redirects to `/auth/customer?callbackUrl=/customer/bookings`.

## Elements

| Element | Selector |
|---------|----------|
| Page heading | `h1:has-text('My Bookings')` |
| Upcoming tab | `button:has-text('Upcoming')` |
| Past tab | `button:has-text('Past')` |
| Cancelled tab | `button:has-text('Cancelled')` |
| Booking cards/rows | Booking list items |

## Available Actions

1. **Switch tabs** — click Upcoming/Past/Cancelled
2. **View booking details** — click on a booking item

## Navigation

- **From:** Navbar after customer login
- **If not logged in:** Redirects to `/auth/customer?callbackUrl=/customer/bookings`

## Expected

- Heading visible
- Three tabs visible
- Upcoming tab active by default
- Booking list items visible (or empty state)

## Validation Checklist

- [ ] Page loads with heading
- [ ] Three tabs visible
- [ ] Upcoming tab is default active
- [ ] Tab switching works
- [ ] Unauthenticated redirect to login works
- [ ] No console errors
