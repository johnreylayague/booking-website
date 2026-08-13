---
name: authentication-testing
description: Use when testing login, logout, session lifecycle, password rules, protected-route redirects, auto-redirect for signed-in users, and session expiry.
---

# Authentication Testing

## Trigger
When the QA agent needs to verify:
- Customer, staff, and admin login flows work correctly
- Logout invalidates the session
- better-auth session cookie is set and valid after login
- Protected routes redirect unauthenticated users to the correct login page
- Signed-in users are auto-redirected away from login pages (e.g., `/auth/customer` → `/customer/profile`)
- Session expiry is enforced
- Password validation rules are enforced (min length, etc.)
- `/api/auth/get-session` returns the correct user object
- `proxy.ts` redirects are working correctly

## When NOT to invoke
- Testing role-based access beyond authentication (e.g., admin vs customer) → use `authorization-testing`
- Testing XSS in auth forms → use `security-testing`
- Testing booking UI after auth → use `ui-testing` or `form-validation-testing`
- Testing DB writes after auth → use `database-testing`

## Procedure

1. **Read the auth spec** — `docs/testing/APP_MAP.md` for auth routes, `docs/testing/TEST_USERS.md` for test accounts.
2. **Read better-auth config** — look for `better-auth` setup in `app/**/auth*.ts` or `lib/auth*`.
3. **Test each login flow**:
   - Navigate to `/auth/customer`, fill credentials, submit
   - Verify session cookie is set (check `document.cookie` or devtools)
   - Verify redirect to `/customer/profile`
   - Use `verifySession` helper from `tests/helpers.ts` to confirm session
4. **Test logout** — call logout action, verify cookie cleared, verify `/customer/*` redirects to login.
5. **Test auto-redirect** — as a logged-in customer, navigate to `/auth/customer` → should redirect to `/customer/profile`.
6. **Test session expiry** — if a short-lived test account exists, let it expire and verify redirect.
7. **Test password rules** — submit login with short password, weak password, missing fields → verify Zod error messages.
8. **Test protected routes** — as an unauthenticated user, navigate to `/customer/bookings` → should redirect to `/auth/customer`.
9. **Tail dev log** after server actions; run MariaDB triage if "Aborted connection" appears.

## Reusable references
- Test users: `docs/testing/TEST_USERS.md`
- Helpers: `tests/helpers.ts` (`adminLogin`, `customerLogin`, `customerSignup`, `staffLogin`, `verifySession`, `clearSession`)
- App routes: `docs/testing/APP_MAP.md`

## Output
- Per-flow: login success/fail, cookie presence, redirect target
- Session lifecycle check (create → use → expire / revoke)
- Auto-redirect behavior per route
- Protected route coverage
- Bugs filed with evidence
