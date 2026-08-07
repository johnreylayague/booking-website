---
name: form-validation-testing
description: Use when testing form submissions — valid input, invalid input, empty required fields, boundary values, type mismatches, duplicate submissions, and XSS payloads.
---

# Form Validation Testing

## Trigger
When the QA agent encounters a form that accepts user input:
- Booking form (court detail page)
- Login / signup forms
- Admin CRUD forms (create/edit court, create/edit user, create/edit page)
- Profile update form
- Any `<form>` element with Zod-backed validation

## When NOT to invoke
- Purely informational form (no submission) → use `ui-testing`
- Auth flows (login redirect, session behavior) → use `authentication-testing`
- API-level testing (server action response shape) → use `api-testing`

## Procedure

1. **Identify the form** — read `docs/workflow/03-developer-guide.md` for the form/server-action pattern used in this app.
2. **Map fields** — list all inputs: name, type, required/optional, Zod validation rules (from schema if visible).
3. **Draft test matrix** — cover:
   - Empty required fields
   - Valid input (happy path)
   - Invalid types (string where number expected, email without @, etc.)
   - Boundary values (max length, min date in past, max date in future)
   - XSS payloads (`<script>alert(1)</script>`, `' OR '1'='1`, `"><img src=x onerror=alert(1)>`, etc.)
   - Duplicate submission (submit twice rapidly)
   - Browser autofill vs expected behavior
4. **Execute per field** — fill, submit, assert Zod error message renders correctly.
5. **Verify error UX** — error messages must be visible, specific, and associated with the correct field.
6. **Cross-field validation** — e.g., end date before start date.
7. **After submission** — verify success state (redirect / toast / updated list) OR field-level errors.
8. **Tail dev log** after every server action and run MariaDB triage if needed.

## XSS Payloads to try
```
<script>alert(1)</script>
<img src=x onerror=alert(1)>
"><img src=x onerror=alert(1)>
javascript:alert(1)
'><script>alert(1)</script>
&apos; OR &apos;1&apos;=&apos;1
```

## Reusable references
- Backend conventions: `docs/workflow/06-backend-conventions.md`
- Form patterns: `docs/workflow/03-developer-guide.md`
- Selectors: `docs/testing/SELECTORS.md`
- Helpers: `tests/helpers.ts`

## Output
- Per-field: valid/invalid/empty/boundary/XSS results
- Zod error message accuracy check (correct field, correct message)
- XSS sanitization audit (does React escape output?)
- Bugs filed with evidence
