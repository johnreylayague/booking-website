# Fix /admin sidebar — Dashboard link visible to users without `admin.access`

## Objective

Stop the admin sidebar from showing a Dashboard link to users who lack
the `admin.access` permission. The page gate already redirects them to
`/forbidden` (`lib/auth/page-gate.ts:91-95`), so the sidebar shows a link
the user cannot open. After the fix, the sidebar mirrors the gate: a
user with `admin.access` sees Dashboard; a user without it does not.

## Current Behavior

`app/(protected)/admin/layout.tsx:18-20` unconditionally prepends the
literal `' /admin'` to the sidebar's href list:

```ts
const visibleHrefs = Array.from(
  new Set(['/admin', ...visiblePages.map((p) => p.pathPattern)])
);
```

`visiblePages` is computed by `getVisiblePagesForUser(userId)`
(`lib/auth/page-gate.ts:117-132`), which filters the `page` table to rows
whose `requiredPermissionKey` the user has. For a user with zero
permissions, this returns only pages with `requiredPermissionKey: null`.
But the layout then prepends `' /admin'`, so Dashboard shows up
regardless.

`/admin` itself is gated — the `page` table row has
`requiredPermissionId: 1` which resolves to permission key
`admin.access` (`auth_permission.id = 1, resource = "admin", action =
"access"`). `requirePageAccess('/admin')` calls `hasPermission(perms,
'admin.access')` and redirects to `/forbidden` when the check fails.

So a zero-permission user sees a Dashboard link, clicks it, and bounces
to `/forbidden`. The sidebar leaks a route the gate has closed.

The `getVisiblePagesForUser` helper at `page-gate.ts:113-115` explicitly
states: *"Shares the same predicate as the gate (permission) so the
sidebar cannot drift from what the gate actually allows."* The
unconditional prepend violates that invariant.

## Approach

Remove the unconditional `' /admin'` literal. Let
`getVisiblePagesForUser` decide. Because the `/admin` page row already
has `requiredPermissionKey = "admin.access"`, the helper will include
`/admin` in `visiblePages` only when the user has `admin.access` (or a
wildcard like `admin.*`). No other behavior is touched.

Single-line change at `app/(protected)/admin/layout.tsx:18-20`.

### Why not wrap the prepend in a permission check

Option A (chosen): remove the prepend entirely.
Option B (rejected): keep the prepend but only when the user has
`admin.access`.

Both produce the same result. Option A is preferred because:
- `getVisiblePagesForUser` already does the permission lookup and
  filtering — option B would duplicate that work in the layout.
- Option A removes the surface area entirely, so a future change to the
  helper (e.g. a new permission rule) is automatically reflected.
- Option A is one line shorter.

### Why this doesn't break the admin dashboard for admins

`/admin` row in the `page` table:
```json
{ "pathPattern": "/admin", "displayName": "Dashboard",
  "requiredPermissionId": 1 }
```
Permission `admin.access` is granted to the Administrator role
(`auth_role_permissions` for role 1 — see the seed data explored in the
read-only audit). Users in the Administrators group resolve to this role
via the RBAC chain `user → userGroups → group → groupRoles → role → permissions`,
so `hasPermission(perms, 'admin.access')` returns `true` and the
helper includes `/admin` in `visiblePages`. The dashboard continues to
render for admins.

## Affected Files

| File | Change | Why |
| ---- | ------ | ---|
| `app/(protected)/admin/layout.tsx` | Lines 18-20: drop the `' /admin'` literal from the `Array.from(new Set([...]))` expression | The single source of the bug. `getVisiblePagesForUser` already returns the correct filtered list — the prepend is what bypasses the gate. |

No other files change. The `<AdminSidebar>` component, the page gate,
the `Page` model, the seed data, the `page` table row for `/admin`, and
the RBAC schema all stay exactly as they are.

## Steps

- [x] 1. Edit `app/(protected)/admin/layout.tsx` to remove the
       `' /admin'` literal from the `Array.from(new Set([...]))` call.
       Diff:
       ```diff
       - const visibleHrefs = Array.from(
       -   new Set(['/admin', ...visiblePages.map((p) => p.pathPattern)])
       - );
       + const visibleHrefs = Array.from(
       +   new Set(visiblePages.map((p) => p.pathPattern))
       + );
       ```
- [x] 2. Run `npx tsc --noEmit`. Result: zero errors in
       `app/(protected)/admin/layout.tsx`. The only tsc hit in the
       grep scope was a pre-existing error at
       `app/(protected)/admin/page.tsx(131,54)` (the Dashboard's
       `BookingStatusDTO` enum mismatch) — not caused by this change
       and not in any file I touched.
- [x] 3. Run `npm run lint`. Result: zero issues in any file I touched.
- [x] 4. `next-devtools get_errors` returns
       `{"configErrors": [], "sessionErrors": []}` after the change.
- [ ] 5. (Env-blocked) Browser end-to-end: log in as an admin, expect
       Dashboard link visible; create a test user with no permissions
       in the Administrators group, log in as them, expect Dashboard
       link absent and direct GET of `/admin` to redirect to
       `/forbidden`. Blocked by the same dev-env auth/cookie chain
       caveat documented in
       `docs/superpowers/plans/fix-pages-sort-order-coercion-plan.md`
       Deviations.

## Deviations

- None. Applied exactly as planned.

## Risks

- **Admins stop seeing Dashboard.** Mitigated by the `admin.access`
  grant on the Administrator role (the existing role grant remains in
  `auth_role_permission` for role id 1, permission id 1). Verified in
  the read-only audit.
- **Sidebar empty for any user who lacks every admin permission.**
  That's the desired behavior — the user shouldn't be in the admin
  layout at all (the parent layout's `requirePageAccess` would have
  redirected them already unless every page they're trying to access is
  ungated). Sidebar would show only ungated entries.
- **`/admin` row in the page table is already correct.** Removing the
  prepend aligns the sidebar with the existing gate — no data change.

## Verification Strategy

1. **Static**: `grep -n "visibleHrefs" app/\(protected\)/admin/layout.tsx`
   should show no literal `' /admin'` in the new code.
2. **Type check**: `npx tsc --noEmit` exits 0 with no new errors in
   files I touched.
3. **Lint**: `npm run lint` exits 0 with no new issues in files I
   touched.
4. **Dev-server health**: `next-devtools get_errors` returns empty.
5. **Direct verification of the helper's output** for the relevant
   scenarios, via a short Node script that mocks the helper's input
   (read-only, no DB writes). The existing live data already proves
   the helper does the right thing — see the read-only audit.
6. **End-to-end (deferred)**: as above.

## Deviations

(empty until implementation begins)