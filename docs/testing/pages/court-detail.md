# Court Detail Page

**URL:** `/courts/[id]`

**Purpose:** View court details and make a booking.

## Elements

| Element | Selector |
|---------|----------|
| Page heading | `h1` (court name) |
| Calendar grid | `[role="grid"]` |
| Time slots | `button:has-text(':00')` |
| Book Now button | `button:has-text('Book Now')` |
| Court info | Various text elements |

## Available Actions

1. **Select date** — click on an enabled date in calendar
2. **Select time slot** — click on a `:00` time slot button
3. **Book Now** — click Book Now button after selecting date+time

## Navigation

- **From:** Home page (`/`) via court card click
- **Book Now click (logged in):** → `/checkout`
- **Book Now click (not logged in):** → `/auth/customer?callbackUrl=/courts/[id]`

## Expected

- Heading with court name visible
- Calendar grid visible
- Time slots appear after selecting a date
- Book Now button appears after selecting date + time slot
- If not logged in, clicking Book Now redirects to login

## Validation Checklist

- [ ] Page loads with court heading
- [ ] Calendar grid visible
- [ ] Clicking a date shows time slots
- [ ] Clicking a time slot enables Book Now button
- [ ] Book Now redirects appropriately (login or checkout)
- [ ] No console errors
