---
name: api-testing
description: Use when testing API endpoints and server actions directly — status codes, payload shapes, auth/authZ headers, error response format, retries, and timeouts.
---

# API Testing

## Trigger
When the QA agent needs to verify:
- A server action returns the correct `{data, errors}` shape
- An API route (`/api/*`) returns correct HTTP status codes
- Auth headers are validated correctly (or missing auth returns 401)
- Role-based access returns correct HTTP status (401 / 403 / 200)
- IdempotencyKey behavior on booking creation
- Retry/backoff on transient failures
- Request timeouts are handled gracefully

## When NOT to invoke
- Testing browser UI behavior → use `ui-testing` or `form-validation-testing`
- Testing auth flows in the browser (redirects, session cookies) → use `authentication-testing`
- Database consistency → use `database-testing`
- Performance/load testing → use `performance-testing`

## Procedure

1. **Identify the API surface** — walk `app/**/route.ts` and server actions. List endpoints, methods, auth requirements.
2. **Check the app map** — `docs/testing/APP_MAP.md` for route→endpoint mapping.
3. **Draft test cases** per endpoint:
   - Happy path: correct method + payload → expected 200/201 + `{data:...}`
   - Missing auth → expected 401
   - Wrong role → expected 403
   - Malformed payload → expected 422 + `{errors:{...}}`
   - Duplicate submission with same idempotencyKey → expected 409 or same `{data}` response
4. **Execute** — use `curl` or a lightweight HTTP client (no Postman needed). Log request + response.
5. **Retry test** — for POST endpoints, fire the same request 3 times with 1s delay. Verify consistent behavior.
6. **Auth injection test** — take a valid customer session cookie and replay it as an admin endpoint; should return 403.
7. **Tail dev log** after each server action, run MariaDB triage if the "Aborted connection" pattern appears.
8. **File bugs** for every deviation from expected shape.

## Expected shapes (verify these match the app's convention)
```typescript
// Success
{ data: { ... } }
// Validation error
{ errors: { fieldName: [{ message: "..." }] } }
// Auth error
{ error: "Unauthorized" }
// AuthZ error
{ error: "Forbidden" }
```

## Reusable references
- App routes: `docs/testing/APP_MAP.md`
- Auth testing: `tests/helpers.ts` (session helpers)
- MariaDB triage: qa-engineer body section 5

## Output
- Per-endpoint: method, URL, request, response, expected vs actual
- Status code audit
- Auth/authZ audit
- Idempotency check
- Bugs filed with request/response evidence
