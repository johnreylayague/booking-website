---
name: authorization-testing
description: Use when testing role-based access — 4-role by 7-route matrix, cross-role boundaries, admin self-edit guard, last-manager guard, and direct API bypass attempts.
---

# Authorization Testing

## Trigger
When the QA agent needs to verify that **which users can access which resources**:

- Admin vs customer vs staff vs super-admin accessing `/customer/*`, `/admin/*`, `/staff/*`
- RBAC capability matrix (which role can do what: create_booking, manage_users, manage_courts, etc.)
- Admin self-edit guard (admin cannot demote themselves to customer)
- Last-manager guard (cannot delete the last admin/super-admin)
- Direct API bypass (accessing admin endpoints with a customer session cookie)
- ID tampering (accessing `/admin/courts/edit/999` where 999 belongs to another org)
- Horizontal privilege escalation (customer A accessing customer B's booking)

## When NOT to invoke
- Testing whether login itself works → use `authentication-testing`
- Testing XSS or injection → use `security-testing`
- Testing UI layout or visual behavior → use `ui-testing`
- Testing DB write consistency → use `database-testing`

## Procedure

1. **Map the RBAC matrix** — read `prisma/schema.prisma` for role definitions and capabilities. Read `docs/testing/APP_MAP.md` for route-role mapping.
2. **Build the 4×N matrix**: rows = roles (admin, super-admin, staff, customer); columns = routes/features (view bookings, edit court, manage users, etc.).
3. **Login as each role** using helpers from `tests/helpers.ts`.
4. **For each cell in the matrix**:
   - As that role, attempt to access the resource
   - Expected: authorized → 200 + data OR unauthorized → 403/redirect
   - If actual differs from expected → file a bug
5. **Cross-role boundary tests**:
   - As customer, try to access `/admin/*` → expect 403 or redirect to `/forbidden`
   - As staff, try to access `/admin/rbac` → expect 403
   - As admin, try to delete your own admin role → expect guard to block
   - As admin, try to delete the last super-admin → expect guard to block
6. **API bypass test** — as customer, copy your session cookie and replay it against an admin API endpoint via curl. Should return 403.
7. **ID-tampering test** — access `/admin/courts/edit/<id-of-another-org>` → expect 404 or 403.
8. **Tail dev log** after every server action; run MariaDB triage if needed.

## Roles reference
- **customer** — can book, view own bookings, edit own profile
- **staff** — can view all bookings, manage availability
- **admin** — can manage courts, pages, view all bookings
- **super-admin** — can manage users + RBAC, all admin abilities

## Reusable references
- Schema: `prisma/schema.prisma`
- App map: `docs/testing/APP_MAP.md`
- Test users: `docs/testing/TEST_USERS.md`
- Helpers: `tests/helpers.ts`

## Output
- 4×N RBAC matrix with pass/fail per cell
- Cross-role boundary test results
- Admin self-edit guard result
- Last-manager guard result
- ID-tampering results
- Bugs filed with role + endpoint + expected vs actual
