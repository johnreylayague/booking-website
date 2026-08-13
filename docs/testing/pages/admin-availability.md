# Admin Availability

**URL:** `/admin/availability`

**Purpose:** Manage court operating hours.

## Elements

| Element | Selector |
|---------|----------|
| Page heading | `h1:has-text('Manage Availability')` |
| Calendar grid | `[role="grid"]` |

## Available Actions

1. **Select date** — click on a date in calendar
2. **Set operating hours** — modify open/close time
3. **Mark closed** — toggle closed status for a day

## Navigation

- **From:** Sidebar navigation

## Expected

- Heading visible
- Calendar grid visible

## Validation Checklist

- [ ] Page loads with heading
- [ ] Calendar grid visible
- [ ] Date selection works
- [ ] No console errors
