# Admin Layout-Level 404 Page (Dynamic Prefix Detection)

## Objective

When a user navigates to a non-existent route inside a gated UI area (currently `/admin/`, `/staff/`, `/customer/`), render a **404 page inside the area's layout** so the area's chrome (e.g. admin sidebar) stays visible. The "gated UI area" set must come from the **`Page` table** — specifically its `pathPattern` column — and not from hardcoded strings. If someone later adds `/vendor/*` to the Page table, that area automatically gets its own 404 boundary behavior.

## Current Behavior

`lib/auth/page-gate.ts:38-46` checks three hardcoded prefixes to decide whether an unmatched path is a "gated area no-match" (redirect to `/forbidden`) or a public-area no-match (pass through):

```ts
if (
  pathname.startsWith('/admin') ||
  pathname.startsWith('/staff') ||
  pathname.startsWith('/customer')
) {
  redirect('/forbidden');
}
```

The data this list shadows already lives in the `Page` table (`page.pathPattern`). MySQL MCP confirms the live rows:

```
/, /admin, /admin/availability, /admin/bookings, /admin/courts, /admin/courts/*,
/admin/pages, /admin/rbac, /api/auth/**, /auth, /customer, /customer/bookings,
/customer/checkout, /customer/profile, /staff
```

`mcp__mysql__run_select_query` against `SELECT pathPattern, routeType FROM page` (executed during planning).

The hardcoded list is duplicated state. It also produces a **whole-page redirect** to `/forbidden` for `/admin/nonexistent`, which removes the admin sidebar — the exact problem in the report.

There is no `not-found.tsx` anywhere in the repo. Both `matchPage` (`lib/auth/page-access.ts:15`) and `getVisiblePagesForUser` (`lib/auth/page-gate.ts:117`) already consume the same `getAllActivePages()` (React-`cache()`'d at `lib/queries/pages.ts:75`), so the prefix derivation can ride on that one cached fetch.

## Approach

Two coupled changes:

1. **Derive protected prefixes from the Page table.** Add a helper in `lib/queries/pages.ts` that, from the cached `getAllActivePages()` result, computes a `Set<string>` of top-level path segments (`/admin`, `/staff`, `/customer`, etc.). Use that set in `requirePageAccess` to replace the hardcoded `startsWith()` chain.
2. **Render 404 inside the admin layout.** For the `/admin/*` no-match branch, call `notFound()` so Next.js renders a new `app/(protected)/admin/not-found.tsx` — a segment-level boundary that keeps `app/(protected)/admin/layout.tsx` (and therefore `<AdminSidebar />`) wrapping the 404 UI. Per the bundled docs (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/not-found.md`):
   - "In the component hierarchy, `not-found.js` renders between `loading.js` and `page.js`."
   - The root `app/not-found.js` "handles any unmatched URLs for your whole application".
   - `notFound()` from `next/navigation` throws `NEXT_HTTP_ERROR_FALLBACK;404` and renders the closest `not-found.tsx`.

### Why this is the right shape

- **One source of truth** — the hardcoded prefix list becomes derived data. Adding a `/vendor/*` row to `Page` automatically gates `/vendor/*` and gets a not-found UI; no code edit needed.
- **Not a whole-page redirect** — `notFound()` does not navigate. The URL stays at `/admin/bogus` and the response is 404. The closest `not-found.tsx` is rendered in place, inside its parent layout.
- **Layout-level** — `app/(protected)/admin/not-found.tsx` is wrapped by `app/(protected)/admin/layout.tsx`, so the admin sidebar remains around the 404 body.
- **Minimal blast radius** — only admin gets a new `not-found.tsx` file. Staff/customer continue redirecting to `/forbidden` for unmatched routes (out of scope for this PR; flagged as follow-up so the dynamic prefix derivation does not silently change their behavior).
- **No extra DB query** — `getAllActivePages()` is already React-`cache()`'d. The new helper derives the set from the cached result.

## Affected Files

| File | Change |
| ---- | ------ |
| `lib/queries/pages.ts` | **Add** `getProtectedPathPrefixes()` — returns `Set<string>` of top-level segments (`/admin`, `/staff`, `/customer`, …) computed from `getAllActivePages()`. Pure derivation; no DB hit. |
| `lib/auth/page-gate.ts` | **Replace** hardcoded `startsWith('/admin' \| '/staff' \| '/customer')` with `getProtectedPathPrefixes()` lookup. Import `notFound` from `next/navigation`. For the `pathname.startsWith('/admin')` sub-branch only, call `notFound()`. Keep `redirect('/forbidden')` for `/staff/*` and `/customer/*` no-match (with a `// TODO` comment). Update the surrounding comment block to document the new split. |
| `app/(protected)/admin/not-found.tsx` | **New** admin segment-level 404 component. Mirrors `app/forbidden/page.tsx` styling but renders *inside* the admin layout (no `min-h-screen` outer chrome — the layout provides that). |

No other files change. `matchPage`, the admin layout, the protected layout, and the sidebar are untouched.

## Steps

- [ ] 1. Add `getProtectedPathPrefixes()` to `lib/queries/pages.ts`. Implementation: call cached `getAllActivePages()`, filter to `routeType === 'UI'`, take the prefix of each `pathPattern` up to (but not including) the second `/` (so `/admin/courts/*` → `/admin`; `/` → `` and is dropped), and return as a `Set<string>`.
- [ ] 2. Update `lib/auth/page-gate.ts`:
   - Import `notFound` from `next/navigation`.
   - Replace the hardcoded `startsWith()` chain with a `protectedPrefixes.has(getTopSegment(pathname))` check, where `getTopSegment()` is a small helper (regex `/^\/([^/]+)/`).
   - When the matched prefix is `/admin`, call `notFound()`. For `/staff` and `/customer`, keep `redirect('/forbidden')` with a `// TODO` line pointing at the dynamic version (adds the new file later without surprises).
   - Add a JSDoc note that the prefix set is derived from the Page table, not hardcoded.
- [ ] 3. Create `app/(protected)/admin/not-found.tsx` with a simple 404 body (title, description, link back to `/admin`). Center it inside the layout's content padding — no outer flex/min-h-screen chrome, since `app/(protected)/admin/layout.tsx` already provides `<div className="flex-1 p-8 overflow-auto">`.

## Risks

- **Derivation edge cases.** Paths like `/` (one-segment) or `/admin` (no second slash) need handling: `getTopSegment('/')` → `''` (empty), `getTopSegment('/admin')` → `/admin` (kept). The helper should drop empty results. API routes (`/api/auth/**`) are excluded by filtering `routeType === 'UI'` first.
- **HTTP status.** `notFound()` returns a 404 status for non-streamed responses (admin pages are async server components, so this is fine) and 200 for streamed. Worth confirming with `curl -I` during verification since link-check tooling may rely on it.
- **Cascading layout.** `not-found.tsx` is wrapped by `layout.tsx` and `error.tsx` in the same segment. There is no `loading.tsx` and no `error.tsx` at the admin segment, only the parent `app/(protected)/admin/error.tsx`. So the 404 body is wrapped by `<AdminSidebar />` + admin layout only — verify visually that the sidebar still renders.
- **`matchPage` cache interference.** `getAllActivePages()` is `cache()`-wrapped, so calling it from both `matchPage` and the new `getProtectedPathPrefixes()` (which both run inside `requirePageAccess`) returns the same in-flight promise result. No double fetch.
- **Public routes with no Page row.** A URL like `/random-thing` still has top segment `/random-thing` which is not in the protected set, so it falls through the existing "public route" return path — preserved.

## Verification Strategy

1. **Type-check** — `npx tsc --noEmit` (or the project's type-check script). Confirms `notFound` import path and that the new helper types are sound.
2. **Lint** — `npm run lint`.
3. **Build** — `npm run build`. Catches malformed segments (e.g. a `not-found.tsx` that does not default-export a React component).
4. **Live DB sanity** — re-run `mcp__mysql__run_select_query` for `SELECT pathPattern FROM page WHERE routeType='UI'` to confirm the derived set contains `/admin`, `/staff`, `/customer`, `/auth` (and not `/` or `/api/*`).
5. **Manual browser checks** with `npm run dev`:
   - `/admin/bogus` → 404 page **with** admin sidebar visible, URL still `/admin/bogus`. Tab title reflects the 404.
   - `/admin/courts` (real route) → unchanged.
   - `/staff/bogus` → still redirects to `/forbidden` (out of scope).
   - `/auth/login` → still works (public path with matching Page row).
   - Unauthenticated user hitting `/admin/courts` → still redirects to `/auth/login?...` (login gate precedes the gate's no-match branch).
6. **Response status** — `curl -I http://localhost:3000/admin/bogus` should report `HTTP/1.1 404`.

## Deviations

(empty until implementation begins)
