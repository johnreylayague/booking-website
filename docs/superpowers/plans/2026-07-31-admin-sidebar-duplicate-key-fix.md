# Fix: Duplicate `/admin` key in AdminSidebar

## Objective

Eliminate the React console warning "Encountered two children with the same key, `/admin`" raised by `AdminSidebar` so the dashboard nav is rendered exactly once.

## Current Behavior

`AdminSidebar` renders a `<Link>` for every entry in `entries`, which is derived from the `visibleHrefs` prop using `href` as the React `key` (`components/admin/admin-sidebar.tsx:84`).

For admin users, the upstream build of `visibleHrefs` produces two `/admin` entries. The build site is `app/(protected)/admin/layout.tsx:18`:

```ts
const visibleHrefs = ['/admin', ...visiblePages.map((p) => p.pathPattern)];
```

`visiblePages` comes from `getVisiblePagesForUser(session.user.id)` (`lib/auth/page-gate.ts:131-152`), which returns every active row from the `Page` table the user is allowed to see. The seed includes a row whose `pathPattern` is exactly `/admin` (`prisma/seed.ts:161`, `displayName: 'Dashboard'`, gated by the `administrators` group). For an admin user that row passes the filter, so the spread adds a second `/admin`. The `AdminSidebar` then maps that array and emits two `<Link key="/admin">` siblings, triggering the warning.

Why this is a real bug and not just noise:

- The two children render duplicate, identical links, so the second one is at best a wasted DOM node and at worst causes flicker as React reuses the wrong mount.
- The warning is "unsupported and could change in a future version" — Next.js can legitimately start dropping one of the duplicates.

## Approach

Deduplicate the `visibleHrefs` array in the layout before handing it to the sidebar. The layout is the right place because:

- The duplicate originates from two layers contributing the same href (the hardcoded prepend and the DB-driven visible pages) and the layout is where the two layers meet.
- It keeps `AdminSidebar` simple: it already trusts that `visibleHrefs` is the authoritative list, just add a no-dup guarantee one level up.
- It is the minimal change — no schema, no Prisma, no changes to `getVisiblePagesForUser` semantics, no change to the `Page` table (which is the source of truth and intentionally includes `/admin`).

Alternative considered: remove the hardcoded `'/admin'` prepend and rely on the DB row. Rejected because the prepend exists as a defensive fallback in case the dashboard row is missing or inactive; removing it would silently hide the dashboard if the seed is incomplete. Dedup keeps both layers safe.

Concrete fix: replace the array literal with `Array.from(new Set(['/admin', ...visiblePages.map((p) => p.pathPattern)]))`. This preserves the existing order (dashboard first, then the rest in `sortOrder`), which matches the current sidebar rendering.

## Affected Files

| File | Change |
| ---- | ------ |
| `app/(protected)/admin/layout.tsx` | Wrap the `visibleHrefs` construction in `Array.from(new Set(...))` so the same `pathPattern` cannot appear twice. |
| `docs/superpowers/plans/2026-07-31-admin-sidebar-duplicate-key-fix.md` | This plan. |

No changes needed in `components/admin/admin-sidebar.tsx` — its `key={href}` is correct once the input array is unique.

## Steps

- [x] 1. Edit `app/(protected)/admin/layout.tsx:18` to deduplicate `visibleHrefs`.
- [x] 2. Run `npx tsc --noEmit` (or the project's type check) to confirm no type errors.
- [x] 3. Reload an admin page in the dev server and confirm the duplicate-key warning is gone.

## Risks

- Low. The change is a one-line idempotent transform on an in-memory array before it is passed to a client component. It cannot widen or narrow the set of pages the user sees.
- One subtle ordering point: `Set` preserves insertion order, so the first occurrence wins. The layout already prepends `/admin` before the spread, so the dashboard row remains first — matching today's visible behavior.

## Verification Strategy

- Type check passes (`npx tsc --noEmit`).
- Dev server logs show no `Encountered two children with the same key` warning when navigating to `/admin` as an admin.
- Manual verification: the sidebar still shows the Dashboard, Manage Courts, Availability, Bookings, RBAC, Pages links in the same order.

## Deviations

(none yet)
