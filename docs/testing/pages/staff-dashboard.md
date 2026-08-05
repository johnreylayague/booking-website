# Staff Dashboard

**URL:** `/staff`

**Purpose:** Staff dashboard (placeholder UI).

**Auth:** Requires staff login. Unauthenticated access redirects to `/auth/staff/login?callbackUrl=/staff`.

## Elements

| Element | Selector |
|---------|----------|
| Page content | Placeholder/minimal content |
| Sidebar | Minimal or placeholder sidebar |

## Available Actions

- View dashboard content (minimal/read-only)

## Navigation

- **From:** `/auth/staff/login` (post-login redirect)
- **If not logged in:** Redirects to `/auth/staff/login?callbackUrl=/staff`

## Expected

- Page loads without crash
- Content area visible (minimal/placeholder)

## Notes

This page is a placeholder. Staff UI not fully built yet.

## Validation Checklist

- [ ] Page loads without crash
- [ ] Content area visible
- [ ] Unauthenticated redirect to login works
- [ ] No console errors
