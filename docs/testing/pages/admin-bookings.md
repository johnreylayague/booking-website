# Admin Bookings

**URL:** `/admin/bookings`

**Purpose:** View and manage all bookings.

## Elements

| Element | Selector |
|---------|----------|
| Page heading | `h1:has-text('Bookings')` |
| Search input | Search input |
| Bookings table | `table` |

## Available Actions

1. **Search** — type reference/court name, verify filtered results
2. **View booking** — click row to view details (if detail view exists)

## Navigation

- **From:** Sidebar navigation

## Expected

- Heading visible
- Table with booking rows
- Search filters results

## Validation Checklist

- [ ] Page loads with heading
- [ ] Bookings table visible
- [ ] Search filters results
- [ ] No console errors
