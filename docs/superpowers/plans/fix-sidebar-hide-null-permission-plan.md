# Fix sidebar — hide pages whose `requiredPermissionKey` is null

## Objective

Make the admin sidebar strictly mirror the page-access gate: a page
appears in the sidebar **only if** the user has its required
permission. Pages whose `requiredPermissionKey` is `null` (blank) —
e.g. `/api/auth/**`, `/auth`, `/customer/profile` — must be hidden from
the sidebar, not silently shown to everyone.

The page-access **gate** is unchanged: `requiredPermissionKey = null`
still means "no gate" for actual route access. Public pages remain
reachable by direct URL; only the sidebar stops advertising them.

## Current Behavior

`lib/auth/page-gate.ts:117-132` (`getVisiblePagesForUser`):

```ts
return pages.filter((p) => {
  if (p.requiredPermissionKey && !hasPermission(perms, p.requiredPermissionKey as PermissionString)) {
    return false;
  }
  return true;
});
```

The predicate "keep if no gate **or** user has the gate" treats a
missing gate as "show to everyone". An admin with `admin.access` ends
up with `getVisiblePagesForUser` returning these null-permission rows
alongside the gated ones:

| pathPattern | displayName | requiredPermissionKey |
| --- | --- | --- |
| `/api/auth/**` | Better Auth Routes | `null` |
| `/auth` | Sign In | `null` |
| `/customer/profile` | Profile | `null` |

They appear in the admin sidebar despite being unrelated to the admin
layout. The user's mental model was "blank permission = hidden", but
the actual semantics were "blank permission = no gate = shown to
everyone who can reach the layout".

## Approach

Change the filter in `getVisiblePagesForUser` to the strict form:

```ts
return pages.filter((p) => {
  if (!p.requiredPermissionKey) return false;          // null = hidden
  return hasPermission(perms, p.requiredPermissionKey as PermissionString);
});
```

This matches the rule the user wants: "show iff user has the required
permission". Pages without a required permission are not "free for
everyone" — they're "no row in the sidebar table". They remain
publicly reachable through `requirePageAccess`, which continues to
treat null as "no gate".

### Why only the admin sidebar changes

`grep -rn getVisiblePagesForUser app/` confirms exactly one consumer:
`app/(protected)/admin/layout.tsx:16`. The other layouts render their
own nav:

- `app/(protected)/customer/layout.tsx` — renders `<Navbar>` (shared
  component), no `getVisiblePagesForUser`
- `app/(protected)/staff/layout.tsx` — no sidebar yet (TODO comment)
- `app/(public)/layout.tsx` — renders `<Navbar>`, no
  `getVisiblePagesForUser`
- `components/shared/navbar.tsx` — uses hardcoded links keyed off
  `userKind`, not the `page` table

So a single-line filter change in `page-gate.ts` only affects the
admin sidebar — exactly where the bug is.

### Why we don't change the gate

`requirePageAccess` at `lib/auth/page-gate.ts:91-95` deliberately
skips the permission check when `requiredPermissionKey` is null:

```ts
if (match.page.requiredPermissionKey) {
  ...
}
```

That branch is the only reason `/api/auth/**` (Better Auth catch-all)
and `/auth` (Sign In) remain reachable to unauthenticated visitors.
Tightening this would lock everyone out of sign-in. Per the user's
explicit choice in the AskUserQuestion — *"Sidebar only — gate stays
as-is"* — we leave the gate alone.

### Alternatives considered and rejected

- **Drop null-permission rows from `getAllActivePages`**
  (`lib/queries/pages.ts:71-86`). This would also remove them from the
  page-access gate's input, indirectly affecting `/api/auth/**` route
  matching. Wrong layer.
- **Filter by `routeType` or path prefix in the layout.** Ad-hoc, and
  conflicts with the cleaner "permission-gated everywhere" semantic.
- **Keep the current "show to all" behavior for null.** The user
  explicitly rejected this in the AskUserQuestion — they want
  "hide from all sidebars" semantics.

## Affected Files

| File | Change | Why |
| ---- | ------ | ---|
| `lib/auth/page-gate.ts` | In `getVisiblePagesForUser` (lines ~127-131): change the filter predicate to "show iff user has required permission". Null-permission pages are filtered out. | The single source of the bug. |

No other file changes. `<AdminSidebar>` and `app/(protected)/admin/layout.tsx`
already trust the result of `getVisiblePagesForUser`; the layout just
maps the filtered list to `visibleHrefs`.

## Steps

- [x] 1. Edit `lib/auth/page-gate.ts` to invert the filter predicate in
       `getVisiblePagesForUser`. Also simplified the unauthenticated
       branch to `return []` (consistent with the strict rule: an
       unauthenticated user has no permission-gated pages, and null-
       permission pages are hidden).
- [x] 2. Run `npx tsc --noEmit`. Result: zero new errors in
       `lib/auth/page-gate.ts` or any other file I touched.
- [x] 3. Run `npm run lint`. Result: zero new issues in any file I
       touched.
- [x] 4. `next-devtools get_errors` returns empty
       (`{"configErrors": [], "sessionErrors": []}`).
- [x] 5. Direct verification (Node script mirroring the new filter
       against the live page rows for an admin user with permissions
       `['admin.access', 'pages.*']`):
       ```
       Admin sidebar (strict filter):
         + /
         + /admin
         + /admin/availability
         + /admin/bookings
         + /admin/courts
         + /admin/courts/*
         + /admin/pages
         + /admin/rbac
       HIDDEN from admin sidebar:
         - /api/auth/**         (blank permission)
         - /auth                (blank permission)
         - /customer            (admin lacks customers.access)
         - /customer/bookings   (admin lacks customers.access)
         - /customer/checkout   (admin lacks bookings.create)
         - /customer/profile    (blank permission)
         - /staff               (admin lacks staff.access)
       ```
- [ ] 6. (Env-blocked) Browser end-to-end. Blocked by the same dev-env
       auth/cookie chain caveat documented in
       `docs/superpowers/plans/fix-pages-sort-order-coercion-plan.md`
       Deviations.

## Deviations

- Step 1: the unauthenticated branch (`if (!userId)`) was also
  inverted, from `pages.filter((p) => !p.requiredPermissionKey)` to
  `return []`. The plan called this out as defensive and the
  simulation confirmed there is no real caller passing `undefined`
  userId (`app/(protected)/admin/layout.tsx:16` only ever passes
  `session.user.id`), but the change keeps the two branches
  consistent under the new rule and avoids surprising a future caller.

## Risks

- **A user with no permissions gets an empty admin sidebar.** That's
  correct: by definition, they have no permission-gated pages to see.
  The parent layout would already have redirected them away from
  `/admin/*` unless they can reach at least one admin page.
- **`/customer/profile` will be hidden from the customer sidebar.**
  Wait — confirmed above: the customer layout uses `<Navbar>`
  (hardcoded), NOT `getVisiblePagesForUser`. So `/customer/profile`
  remains reachable from `<Navbar>` for customers. The filter change
  only hides it from the **admin** sidebar, which is what the user
  wants.
- **A future contributor adding a new layout that uses
  `getVisiblePagesForUser` inherits the strict semantics.** That's the
  intended behavior; documenting it here in case.

## Verification Strategy

1. `npx tsc --noEmit` — exit 0, no new errors.
2. `npm run lint` — exit 0, no new issues.
3. `next-devtools get_errors` — empty.
4. Inline check of the filter's output for an admin user against the
   live `page` table. Expected:
   - `/api/auth/**`, `/auth`, `/customer/profile` → excluded (no `requiredPermissionKey`)
   - `/admin`, `/admin/courts`, `/admin/rbac`, etc. → included (admin has `admin.access` and `pages.*`)
5. Browser (deferred).

## Deviations

(empty until implementation begins)