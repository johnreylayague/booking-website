---
name: security-testing
description: Use when probing for security vulnerabilities — XSS in form fields, ID tampering, parameter tampering, RBAC bypass, SQLi probe strings, and CSRF.
---

# Security Testing

## Trigger
When the QA agent needs to verify the app is resilient against:
- XSS in any user-controlled input (forms, URL params, API payloads)
- ID tampering (accessing resources by guessing IDs)
- Parameter tampering (modifying hidden form fields, query params)
- RBAC bypass via direct API access with wrong-role session
- SQL injection in search/filter fields
- CSRF on state-changing operations (booking, booking cancellation)
- Session fixation / session hijacking vectors

## When NOT to invoke
- Testing UI layout or visual behavior → use `ui-testing`
- Testing form validation UX → use `form-validation-testing`
- Testing auth flow (login redirect, session cookie) → use `authentication-testing`
- Testing authorization matrix → use `authorization-testing`
- Testing DB consistency → use `database-testing`

## Procedure

1. **Map the attack surface** — identify all user-controlled inputs: forms, URL params (`?courtId=1`), API payloads, search fields, `id` params in URLs.
2. **XSS audit**:
   - Inject into every text input: `<script>alert(1)</script>`, `<img src=x onerror=alert(1)>`, `' OR '1'='1`, `javascript:`
   - Submit and verify output is escaped (React auto-escapes, but check user-generated content rendered in HTML context)
   - Check for `dangerouslySetInnerHTML` usage in components
3. **ID tampering**:
   - Access `/admin/courts/edit/99999` (non-existent) → expect 404 not 500
   - Access `/admin/courts/edit/-1` → expect validation error
   - Access another user's booking by guessing ID: `/customer/bookings/<guessed-id>`
4. **Parameter tampering**:
   - In a booking form, inspect hidden fields (`<input type="hidden" name="courtId" value="1">`) and modify with browser devtools before submit
   - Change `price` or `role` in hidden fields → expect server-side validation to reject
5. **RBAC bypass** (see also `authorization-testing`):
   - Login as customer, copy session cookie, curl an admin endpoint
   - Expect 403
6. **SQLi probe** (in search/filter fields):
   - Submit `'); DROP TABLE bookings; --` in any search or filter input
   - Should be escaped or parameterized — app should not throw a raw DB error
7. **CSRF check**:
   - Identify state-changing operations (booking creation, booking cancellation, user deletion)
   - Check if `SameSite=Strict/Lax` cookie flag is set
   - Check if server actions have CSRF tokens (better-auth handles this, but verify)
8. **Tail dev log** — any raw error exposing stack trace or query = high severity bug.

## XSS Payloads
```
<script>alert(1)</script>
<img src=x onerror=alert(1)>
"><img src=x onerror=alert(1)>
'><script>alert(1)</script>
javascript:alert(1)
&apos; OR &apos;1&apos;=&apos;1
<svg onload=alert(1)>
```

## SQLi Payloads
```
'; DROP TABLE bookings; --
' OR '1'='1
' UNION SELECT * FROM users--
1; DELETE FROM bookings WHERE 1=1--
```

## Reusable references
- App routes: `docs/testing/APP_MAP.md`
- Form patterns: `docs/workflow/03-developer-guide.md`
- Selectors: `docs/testing/SELECTORS.md`
- Helpers: `tests/helpers.ts`

## Output
- Per-input: payload injected, sanitization status, exploitability
- XSS: reflected in page / stored in DB / not exploitable
- ID tampering: expected status vs actual
- Parameter tampering: server rejected vs accepted
- RBAC bypass: blocked vs exploitable
- SQLi: escaped vs raw error exposed
- Bugs filed with severity (P0 = data loss / RCE; P1 = broken auth; P2 = info disclosure)
