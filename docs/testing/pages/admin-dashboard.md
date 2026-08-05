# Admin Dashboard

**URL:** `/admin`

**Purpose:** Overview of the booking system.

## Elements

| Element | Selector |
|---------|----------|
| Page heading | `h1:has-text('Admin Dashboard')` |
| Today's Bookings stat card | StatCard with "Today's Bookings" |
| Today's Revenue stat card | StatCard with "Today's Revenue" |
| Total Courts stat card | StatCard with "Total Courts" |
| Upcoming Bookings stat card | StatCard with "Upcoming Bookings" |
| Recent Bookings table | `table` with columns: Reference, Court, Date, Amount, Status |
| Sidebar | `text=CourtAccess`, `text=Admin` badge |
| Sidebar nav links | Various `/admin/*` links |

## Available Actions

- View stat cards (read-only)
- View recent bookings table (read-only)
- Navigate to other admin pages via sidebar

## Navigation

- **From:** `/auth/admin/login` (post-login redirect)
- **To:** Any `/admin/*` page via sidebar

## Expected

- Heading visible
- 4 stat cards visible
- Recent Bookings table with data rows
- Sidebar with navigation links
- Admin badge visible

## Validation Checklist

- [ ] Page loads with heading
- [ ] All 4 stat cards visible with values
- [ ] Recent Bookings table visible with header and data rows
- [ ] Sidebar navigation visible
- [ ] No console errors
