# Forbidden Page

**URL:** `/forbidden`

**Purpose:** Access denied page shown when user lacks required permission.

## Elements

| Element | Selector |
|---------|----------|
| Heading | Likely `h1` with access denied message (verify from source) |
| Message | Access denied text |
| Return link | Link back to safe page |

## When Triggered

- User authenticated but lacks required `Page` permission
- User accesses unknown protected path (fail-closed)
- No matching `Page` row for the path

## Navigation

- **From:** Any `/admin/*`, `/staff/*`, or `/customer/*` page when access denied

## Expected

- Access denied message visible
- Safe way to return to accessible page

## Validation Checklist

- [ ] Page loads with access denied message
- [ ] No crash
- [ ] No console errors
