# Page Access Gate — Simplify Match, Fix Deny Redirect

## Objective

Two changes to the protected-route gate:

1. **`services/page-service.ts`** — reduce `requirePageAccess` to what it actually needs to do: find the page row for the pathname, read its permission key, check the user has it. Delete the glob-matching machinery.
2. **`app/(protected)/layout.tsx`** — turn the gate's deny throws into real redirects instead of letting them crash into the global error boundary.

## Current Behavior

### 1. The glob matching resolves nothing

`services/page-service.ts:66-89` runs a two-tier match: exact first, then wildcard patterns sorted by specificity.

The wildcard tier is dead:

- Only one wildcard row exists — `SELECT pathPattern FROM page WHERE pathPattern LIKE '%*%'` returns exactly `/api/auth/**` (id 33).
- That path can never reach this gate. `requirePageAccess` is called from one place, `app/(protected)/layout.tsx:26`, and `proxy.ts:35` scopes it to `matcher: ["/admin/:path*", "/staff/:path*", "/customer/:path*"]`. `/api/*` is outside that scope.

So `matchGlob` + `scoreSpecificity` (`data/dto-helpers.ts:77-118`, ~42 lines including a recursive backtracking branch) currently decide **zero** real requests.

Supporting evidence that exact matching is sufficient:

- `pathPattern` is `@unique` (`prisma/schema.prisma:375`) → an exact `.find()` returns at most one row.
- Every seeded protected path is a literal: `/admin`, `/admin/availability`, `/admin/bookings`, `/admin/courts`, `/admin/pages`, `/admin/rbac`, `/admin/test`, `/customer`, `/customer/bookings`, `/customer/checkout`, `/customer/profile`, `/staff`.
- No nested dynamic protected routes exist. `find "app/(protected)" -name page.tsx` returns only literal segments plus `admin/[...slug]/page.tsx`, which is a catch-all that calls `notFound()` (`app/(protected)/admin/[...slug]/page.tsx:14`).

### 2. `PageMatchDTO` carries a field nobody reads

`lib/dto/page.ts:53-57` defines `{ page, isPatternMatch }`. `grep -n "PageMatchDTO|isPatternMatch"` across the repo (excluding docs) returns hits only in `services/page-service.ts` (lines 10, 59, 70, 71, 82) and the interface itself. `isPatternMatch` is written twice and **never read**.

The return value is discarded entirely — the sole caller does a bare `await requirePageAccess(pathname)` (`app/(protected)/layout.tsx:26`) and ignores the result.

### 3. The deny path never redirects

The gate throws three messages:

| Line | Throw | Meaning |
| ---- | ----- | ------- |
| `page-service.ts:63` | `Error('Unauthorized')` | no session |
| `page-service.ts:88` | `Error('No matching page')` | no `page` row for this path |
| `permission-service.ts:16` (via `requirePermission`) | `Error('Forbidden: missing permission "X"')` | session ok, permission missing |

`page-service.ts:41-45` documents that the caller maps these to redirects. The caller does not — `app/(protected)/layout.tsx:26` is a bare `await` with no `try`/`catch`. Every deny becomes an unhandled server exception → `app/global-error.tsx`. The user sees a crash page, never `/forbidden` (`app/forbidden/page.tsx` exists and is unreachable from this path).

Reachable today:

- `/admin/rbac` without permission 29 → `Forbidden: …` → crash page.
- `/customer/booking/confirmation` — route file exists, no `page` row (confirmed by query) → `No matching page` → crash page on every visit.
- `Unauthorized` is rarer: `proxy.ts:17-26` already bounces requests with no session cookie, so it fires only on a present-but-invalid session.

Scope: `services/page-service.ts`, `data/dto-helpers.ts`, `lib/dto/page.ts`, `app/(protected)/layout.tsx`. Wildcard-permission removal is explicitly **out of scope** — see Scope Boundary below.

## Scope Boundary — Deliberately Split

Wildcard permissions (`pages.*`, `rbac.*`, …) were considered for removal in the same pass and **deliberately deferred to a separate plan**. Removing them is an RBAC data-model change, not a gate change:

- **Data** — 7 wildcard rows in `auth_permission`, 13 role grants across Administrator, Super Admin, Customer. Expanding them means Administrator goes from 7 grants to ~30 (`pages.*` alone covers 16 explicit keys).
- **Code** — 8 files: `lib/auth/permissions-seed.ts` (7 wildcard defs, 5 `*_ALL` constants at lines 98-131, 3 role grant lists at 153-177), `services/page-service.ts:28-29`, `services/booking-service.ts:37`, `services/availability-service.ts:25`, `lib/auth/rbac-policy.ts:42,169`, plus `data/dto-helpers.ts`.
- **Safety risk** — `hasAtLeastOneRbacManager` (`lib/auth/rbac-policy.ts:184-209`) is the guard that prevents deleting the last admin. It keys on `rbac.*` (lines 176, 188). If wildcards disappear without re-pointing it at the four explicit `rbac.` keys, that protection **fails open** and the system can be orphaned.

**This plan therefore leaves `hasPermission` (`data/dto-helpers.ts:143-159`) exactly as-is.** Wildcards keep working. No permission semantics change for any user.

Verified blast radius — nothing outside this plan's four files is affected:

| Symbol | Consumers outside this plan |
| ------ | -------------------------- |
| `matchGlob`, `scoreSpecificity` | none — `services/page-service.ts:5` is the only importer |
| `PageMatchDTO`, `isPatternMatch` | none — the interface plus `services/page-service.ts` |
| `requirePageAccess` | one real caller, `app/(protected)/layout.tsx:26`; all other hits are comments |
| `requirePermission` | 9 other call sites (availability ×4, booking ×3, `page-service.ts:134,145`) — all keep using it unchanged |
| `hasPermission` | 5 consumers — untouched |

**Unrelated bug found while verifying, not fixed here:** `services/availability-service.ts:25` gates on `availability.*`, but no `availability` namespace exists in `auth_permission` (confirmed by grouping all keys by namespace). That grant matches nothing today. Pre-existing, out of scope, worth its own ticket.

## Relationship to prior plans

This finishes work an earlier plan started and left half-done.

`docs/superpowers/plans/page-access-dal-layout-split-plan.md` specified two steps:

1. Make `requirePageAccess` throw instead of `redirect()` — **shipped** (the function now throws at `services/page-service.ts:63,88` and moved from `data/` to `services/`).
2. "Update `app/(protected)/layout.tsx`: wrap the `requirePageAccess(pathname)` call in `try/catch`. On `Error('Unauthorized')` → `redirect(loginRoute + '?callbackUrl=...')`. On any other error → `redirect(FORBIDDEN_PATH)`." — **never done.** No checkbox in that plan is ticked, and the layout is still a bare `await`.

So the deny-path half of this plan is completing step 2 verbatim, not proposing a new design. That plan also chose to keep string-based error matching, listing the fragility as a known, accepted risk ("Out of scope for this refactor — matches the project's existing throw convention"). This plan keeps that decision for consistency.

The glob-simplification half is new work, prompted by the finding that the wildcard tier matches nothing reachable.

`require-page-access-dal-refactor-plan.md` is an earlier iteration of the same function, superseded by the split plan. No conflict.

## Approach

### Gate: exact lookup only

Replace lines 66-89 with a single `.find()` on the already-loaded active pages, then the existing permission check. Three steps, no branching:

1. session → 2. find page by exact pathname → 3. check its permission key.

**Keep `findAllActivePages()` + in-memory `.find()`; do not switch to `findPageByPath()`.** Two reasons:

- `findAllActivePages()` is `cache()`-wrapped (`data/page-dto.ts:26`) and already called by the sidebar in the same request, so the gate adds **zero** extra queries. `findPageByPath()` would add a second round-trip.
- `findPageByPath()` does not filter `isActive` (`data/page-dto.ts:95-133`), so using it would require an extra `isActive` guard in the service — moving a filter the DAL already handles into the service.

**Delete `matchGlob` and `scoreSpecificity`** from `data/dto-helpers.ts`. `page-service.ts:5` is their only importer (verified by grep); nothing else breaks.

**Leave the `/api/auth/**` row in the DB.** It is inert data, not code. Removing it means a seed edit and a data change — separate concern, and harmless to keep. Noted under Risks.

### Permission check: use `can(user.id, key)`, not `requirePermission(key)`

`requirePermission` re-derives the session the gate already has — `services/permission-service.ts:13-18`:

```ts
export async function requirePermission(key: PermissionString): Promise<void> {
  const session = await getSessionUserDTO();   // ← gate already did this at page-service.ts:61
  if (!session) {
    throw new Error('Unauthorized');           // ← unreachable from the gate
  }
  const perms = await getUserPermissions(session.id);
  if (!hasPermission(perms, key)) {
    throw new Error(`Forbidden: missing permission "${key}"`);
  }
}
```

By the time the permission step runs, `user` is non-null (checked at `page-service.ts:61-64`), so that second session lookup and its `Unauthorized` throw can never fire. Two functions own the same precondition, one of them redundantly.

**The needed function already exists — no new query to write.** `services/permission-service.ts:28-34`:

```ts
export async function can(userId: string, perm: PermissionString): Promise<boolean> {
  const userPerms = await getUserPermissions(userId);
  return hasPermission(userPerms, perm);
}
```

It takes the `userId` the gate already holds and returns a boolean. It is **already imported** at `page-service.ts:6` and already used in this same file at lines 147-149 — so this reuses an established in-file pattern rather than introducing one.

**Cost check — this is about clarity, not performance.** Neither path does extra I/O: `getCurrentSession` is `cache()`-wrapped (`data/auth.ts:10`) and `getUserPermissions` is `cache()`-wrapped (`data/permissions-dto.ts:16`). Per request the gate does one session lookup and one permissions query either way. The win is that the session precondition is checked once, in one place, and the permission step reads as a plain boolean test.

**The thrown message stays byte-identical** — `` `Forbidden: missing permission "${key}"` `` — so the layout's mapping and the throw contract at `page-service.ts:41-45` are unaffected.

**`requirePermission` stays imported.** It is still used by `getAllPagesForAdmin` (`page-service.ts:134`) and `getPageRbacCapabilities` (`page-service.ts:145`), where no session is in hand and the lookup is the point. Only the gate stops using it.

### Deny signal: keep throwing strings

The gate keeps its `throw new Error(...)` contract; the layout catches and maps.

Chosen over returning a discriminated result (`{ ok: false, reason }`) because throwing is the established convention — `requirePermission` (`services/permission-service.ts:16`), `requireAuth`, and `booking-service.ts:179` all throw. A typed result would be safer against message drift but breaks consistency across five call sites and still requires catching `requirePermission`'s throw internally.

**This is reversible and worth revisiting** — if you prefer the typed result, say so and I will rewrite this section before implementing.

### Redirect must be outside the try block

`node_modules/next/dist/docs/01-app/03-api-reference/04-functions/redirect.md:52` (Next 16.2.10, bundled docs):

> `redirect` throws an error so it should be called **outside** the `try` block when using `try/catch` statements.

`redirect()` signals by throwing `NEXT_REDIRECT`. Called inside the `try`, our own `catch` would swallow the navigation. So the catch records a destination and the redirect happens after.

**Why `loginRouteFor()`** — already the documented intent for this exact file, `actions/auth-actions.ts:212-215`:

> "Per-prefix route gates (e.g. `app/(protected)/layout.tsx`) use `loginRouteFor()` from `@/constants/routes` instead."

**Why `callbackUrl`** — matches `proxy.ts:21`, which sets the same param on its own login redirect.

**Why the layout owns the redirect, not the service** — `page-service.ts:36-39` deliberately keeps the gate free of HTTP concerns. Moving `redirect()` into the service would make it unusable from non-route callers.

## Before / After

### `services/page-service.ts` — before (lines 57-100)

```ts
export async function requirePageAccess(
  pathname: string
): Promise<PageMatchDTO> {
  // 1. Session check (the project's "session before permission" pattern).
  const user = await getSessionUserDTO();
  if (!user) {
    throw new Error('Unauthorized');
  }

  // 2. Page check. Try exact match first, then glob patterns ordered by
  //    specificity.
  const pages = await findAllActivePages();
  const exact = pages.find((p) => p.pathPattern === pathname);
  let match: PageMatchDTO | null = exact
    ? { page: exact, isPatternMatch: false }
    : null;
  if (!match) {
    const patterns = pages
      .filter((p) => p.pathPattern.includes('*'))
      .sort(
        (a, b) =>
          scoreSpecificity(b.pathPattern) - scoreSpecificity(a.pathPattern)
      );
    for (const p of patterns) {
      if (matchGlob(p.pathPattern, pathname)) {
        match = { page: p, isPatternMatch: true };
        break;
      }
    }
  }
  if (!match) {
    throw new Error('No matching page');
  }

  // 3. Permission check (uses the standard `requirePermission` helper,
  //    same throw convention as every other service).
  if (match.page.requiredPermissionKey) {
    await requirePermission(
      match.page.requiredPermissionKey as PermissionString
    );
  }

  return match;
}
```

### `services/page-service.ts` — after

```ts
export async function requirePageAccess(
  pathname: string
): Promise<PageNavDTO> {
  // 1. Session check (the project's "session before permission" pattern).
  const user = await getSessionUserDTO();
  if (!user) {
    throw new Error('Unauthorized');
  }

  // 2. Page check. `pathPattern` is unique (prisma/schema.prisma:375), so an
  //    exact match returns at most one row.
  const pages = await findAllActivePages();
  const page = pages.find((p) => p.pathPattern === pathname);
  if (!page) {
    throw new Error('No matching page');
  }

  // 3. Permission check. `user` is already non-null from step 1, so use
  //    `can(userId, key)` rather than `requirePermission(key)` — the latter
  //    re-fetches the session we already hold (permission-service.ts:14).
  if (page.requiredPermissionKey) {
    const key = page.requiredPermissionKey as PermissionString;
    const allowed = await can(user.id, key);
    if (!allowed) {
      throw new Error(`Forbidden: missing permission "${key}"`);
    }
  }

  return page;
}
```

44 lines → 25. Imports drop `matchGlob`, `scoreSpecificity`, and `PageMatchDTO`; `can` and `requirePermission` both stay (the latter still serves lines 134 and 145).

### `app/(protected)/layout.tsx` — before (29 lines)

```tsx
import { headers } from 'next/headers';
import { requirePageAccess } from '@/services/page-service';

/**
 * ...
 *   3. redirects to /forbidden or the per-prefix login route on deny.   ← false
 * ...
 */
export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const h = await headers();
  const pathname = h.get('x-pathname')!;
  await requirePageAccess(pathname);        // ← throws escape unhandled

  return <>{children}</>;
}
```

### `app/(protected)/layout.tsx` — after

```tsx
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { FORBIDDEN_PATH, loginRouteFor } from '@/constants/routes';
import { requirePageAccess } from '@/services/page-service';

/**
 * Single shared layout for all protected sections (/admin/**, /staff/**, /customer/**).
 *
 * Reads the URL pathname (injected by proxy.ts as the `x-pathname` header) and
 * runs `requirePageAccess(pathname)`, which:
 *   1. checks the session,
 *   2. finds the Page row for that exact pathname,
 *   3. checks the user has that page's required permission,
 *   4. throws a plain `Error` on deny.
 *
 * This layout owns the HTTP outcome — it maps that throw contract to a real
 * redirect:
 *   - `'Unauthorized'`     → per-prefix login route, with `callbackUrl`.
 *   - `'No matching page'` → /forbidden (fail closed on unknown paths).
 *   - `'Forbidden: …'`     → /forbidden.
 *
 * The sublayouts (admin, staff, customer) handle chrome (sidebar, navbar).
 *
 * Invariant: `proxy.ts` always sets `x-pathname` for any request the protected
 * layout processes (both share the same matcher scope), so the header is
 * guaranteed present.
 */
export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const h = await headers();
  const pathname = h.get('x-pathname')!;

  // `redirect()` signals by throwing NEXT_REDIRECT, so it must be called
  // OUTSIDE the try block — inside, this catch would swallow the navigation.
  // Record the destination here, redirect after.
  let denyRedirect: string | null = null;
  try {
    await requirePageAccess(pathname);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'Unauthorized') {
      const login = loginRouteFor(pathname) ?? FORBIDDEN_PATH;
      denyRedirect = `${login}?callbackUrl=${encodeURIComponent(pathname)}`;
    } else {
      denyRedirect = FORBIDDEN_PATH;
    }
  }

  if (denyRedirect) {
    redirect(denyRedirect);
  }

  return <>{children}</>;
}
```

## Affected Files

| File | Change |
| ---- | ------ |
| `services/page-service.ts` | Collapse lines 66-89 to one exact `.find()`. Swap `requirePermission(key)` for `can(user.id, key)` + explicit throw, so the session is checked once. Return `PageNavDTO` instead of `PageMatchDTO`. Drop `matchGlob`, `scoreSpecificity`, `PageMatchDTO` imports. Update the JSDoc's "Check order" block. |
| `data/dto-helpers.ts` | Delete `scoreSpecificity` (77-81) and `matchGlob` (83-118) plus their section comment. |
| `lib/dto/page.ts` | Delete the now-unused `PageMatchDTO` interface (53-57). |
| `app/(protected)/layout.tsx` | Add `redirect` + routes imports; wrap the call in try/catch; redirect after; correct the stale JSDoc. |

No schema change → no Prisma migration. No DB row changes.

## Steps

- [x] 1. `services/page-service.ts` — replace lines 66-89 with the exact `.find()` + `if (!page) throw`. Change the return type to `PageNavDTO` and return `page`.
- [x] 2. `services/page-service.ts` — replace the `requirePermission(...)` call in the gate with `can(user.id, key)` + an explicit `throw new Error(\`Forbidden: missing permission "${key}"\`)`. Keep the `requirePermission` import (still used at lines 134, 145).
- [x] 3. `services/page-service.ts` — remove `matchGlob`, `scoreSpecificity` from the line 5 import and `PageMatchDTO` from the type import; add `PageNavDTO`. Update the JSDoc "Check order" block to describe the three steps.
- [x] 4. `data/dto-helpers.ts` — delete `scoreSpecificity` and `matchGlob` and their section banner.
- [x] 5. `lib/dto/page.ts` — delete the `PageMatchDTO` interface.
- [x] 6. `app/(protected)/layout.tsx` — add the three imports (top-level, per code-format rule 4).
- [x] 7. `app/(protected)/layout.tsx` — wrap `requirePageAccess` in try/catch assigning `denyRedirect: string | null`; `'Unauthorized'` → login route + `callbackUrl`, everything else → `FORBIDDEN_PATH`.
- [x] 8. `app/(protected)/layout.tsx` — call `redirect(denyRedirect)` after the try/catch inside a braced `if (denyRedirect) { … }` block — no single-line `if`.
- [x] 9. `app/(protected)/layout.tsx` — update the JSDoc to describe the throw→redirect mapping this file now owns.
- [x] 10. Verify (see Verification Strategy). Static checks done; behavioral checks deferred to user — see Deviations.

## Risks

- **The `Forbidden:` message is now built in two places.** `page-service.ts` and `permission-service.ts:20` will each construct `` `Forbidden: missing permission "${key}"` ``. If one is edited without the other, the layout still fails closed (both fall to `/forbidden`), but the strings drift. Acceptable for two call sites; extract a shared helper if a third appears.
- **Any future wildcard `page` row silently stops working.** After this change a row like `/admin/courts/*` matches nothing and its paths fall through to `No matching page` → `/forbidden`. Today no such row exists in a reachable scope. If nested protected routes are added later, they need one literal row each — or the glob support comes back deliberately. This is the main trade-off being accepted.
- **`/api/auth/**` row (id 33) becomes permanently inert.** It already is unreachable; deleting the helpers just makes that explicit. Left in place on purpose — revisit if an API-route gate is ever built.
- **String matching in the layout is brittle.** Editing the throw text in `page-service.ts:63` without updating the layout silently degrades `Unauthorized` to `/forbidden`. Mitigated by the fail-closed default and the contract comment at `page-service.ts:41-45`. The typed-result alternative removes it properly — flagged in Approach.
- **Fail-closed catches unexpected errors too.** A DB outage inside `findAllActivePages()` now redirects to `/forbidden` instead of surfacing the real error, which could read as a permissions bug during an incident. Correct for a gate (never fail open), but worth knowing.
- **`loginRouteFor()` returning null** — only if `x-pathname` is outside the three prefixes, which `proxy.ts:35` prevents. The `?? FORBIDDEN_PATH` fallback covers it without a crash.
- **Redirect loop** — impossible today: all login routes are under `/auth/*` (`constants/routes.ts:18-20`), outside the proxy matcher. Re-check if login routes ever move under a protected prefix.
- **`/customer/booking/confirmation` still 403s** after this change — its `page` row is missing. This converts a crash into a clean `/forbidden`; it does not make the page work. Separate task.

## Verification Strategy

```bash
npx tsc --noEmit     # expect: no new errors; confirms no leftover PageMatchDTO / matchGlob references
npm run lint         # expect: no new errors/warnings (may drop one unused-import warning)
```

Grep guards — all three must return no hits outside `docs/`:

```bash
grep -rn "matchGlob\|scoreSpecificity" --include=*.ts --include=*.tsx .
grep -rn "PageMatchDTO\|isPatternMatch" --include=*.ts --include=*.tsx .
```

MCP error gate (dev server confirmed on port 3000; MySQL connected, 1ms latency):

```
mcp__next-devtools__nextjs_call  port=3000 toolName=get_errors   # expect configErrors: [] and sessionErrors: []
mcp__mysql__test_connection                                      # expect connected: true
mcp__mysql__run_select_query     query="SELECT 1 AS ok"          # expect one row, ok = 1
```

Behavioral checks (Playwright or manual, per `.claude/skills/playwright-testing`):

| Case | Path | Expected |
| ---- | ---- | -------- |
| Allowed | `/admin` as a user with permission 18 | renders, no redirect |
| Allowed, deeper | `/admin/courts` as a user with permission 26 | renders |
| Missing permission | `/admin/rbac` without permission 29 | 307 → `/forbidden` |
| Unknown path | `/admin/typo` | 307 → `/forbidden` (not the crash page) |
| Missing page row | `/customer/booking/confirmation` | 307 → `/forbidden` (was: crash page) |
| No session | clear cookies → `/admin` | 307 → `/auth/admin/login?callbackUrl=%2Fadmin` (proxy handles first) |

Regression guards: sidebar still renders (`getVisiblePagesForUser` untouched but shares `findAllActivePages`); `app/global-error.tsx` no longer reached for any deny case above.

## Addendum — Exact Permission Match in the Gate (needs approval)

Requested after the first 10 steps shipped. **Not yet implemented.**

### The ask

`hasPermission` (`data/dto-helpers.ts:143-159`) walks every dotted prefix looking for a `prefix.*` grant. The gate does not need that — a page stores one explicit `requiredPermissionKey`, so the check should be "does the user hold this key".

### The approach: new function, existing one untouched

Add a second helper rather than editing `hasPermission`, so none of its 5 existing consumers change behavior:

```ts
/**
 * Exact permission check — no wildcard expansion.
 * Use when the needed key is a single concrete grant, e.g. the page gate,
 * where `page.requiredPermissionKey` is always one explicit key.
 *
 * For wildcard-aware checks (`users.*` covering `users.view`), use
 * `hasPermission` instead.
 */
export function hasExactPermission(
  userPerms: PermissionString[],
  needed: PermissionString
): boolean {
  return userPerms.includes(needed);
}
```

**The gate calls it directly, not through `can()`.** `can()` (`services/permission-service.ts:32-33`) delegates to `hasPermission`, so routing through it would keep the wildcard behavior. `page-service.ts` already imports `getUserPermissions` (line 4) and helpers from `dto-helpers` (line 5), so step 3 of the gate becomes:

```ts
if (page.requiredPermissionKey) {
  const key = page.requiredPermissionKey as PermissionString;
  const perms = await getUserPermissions(user.id);
  if (!hasExactPermission(perms, key)) {
    throw new Error(`Forbidden: missing permission "${key}"`);
  }
}
```

`getUserPermissions` is `cache()`-wrapped (`data/permissions-dto.ts:16`) and already loaded for the sidebar, so this stays at zero extra queries. No new service-layer function needed.

### Verified access impact — 2 pages regress

Queried every role × page pair for grants that exist **only** via wildcard:

| Role | Page | Required key | Held only as |
| ---- | ---- | ------------ | ------------ |
| Administrator | `/customer/checkout` | `bookings.create` | `bookings.*` |
| Administrator | `/customer/profile` | `pages.admin.profile` | `pages.admin.*` |
| Super Admin | `/customer/checkout` | `bookings.create` | `bookings.*` |
| Super Admin | `/customer/profile` | `pages.admin.profile` | `pages.admin.*` |

Every other page/role pair already has an explicit grant. **No role loses any `/admin/*` page.** The Customer role is unaffected.

Two ways to close the gap — needs a decision:

- **(a) Accept the regression.** Admin/Super Admin get `/forbidden` on `/customer/checkout` and `/customer/profile`. Defensible if admins are not meant to use customer-facing checkout/profile pages.
- **(b) Add the two explicit grants** (`bookings.create`, `pages.admin.profile`) to both roles in `lib/auth/permissions-seed.ts` and the DB. No behavior change at all. Costs a seed edit plus a data change.

### Out of scope, still

This addendum changes only the gate. `hasPermission` keeps its wildcard logic, and the wildcard *data* (7 rows, 13 grants) stays. Full wildcard removal — including re-pointing the `hasAtLeastOneRbacManager` lockout guard at `lib/auth/rbac-policy.ts:184-209` — remains a separate plan for the reasons in Scope Boundary.

### Addendum — files and exact edits

Three files if you pick option (b); two if you pick (a).

| # | File | Change | Required for |
| - | ---- | ------ | ------------ |
| 1 | `data/dto-helpers.ts` | Add `hasExactPermission` after `hasPermission` (ends line 159). `hasPermission` itself untouched. | both |
| 2 | `services/page-service.ts` | Gate step 3 (lines 74-83) switches from `can()` to `getUserPermissions` + `hasExactPermission`. | both |
| 3 | `lib/auth/permissions-seed.ts` | Add 2 explicit keys to the `admin` and `super-admin` grant lists (lines 152-165), then re-seed. | option (b) only |

---

#### File 1 — `data/dto-helpers.ts`

Insert immediately after `hasPermission` closes at line 159, before `hasAnyPermission`. Nothing is deleted.

```ts
/**
 * Exact permission check — no wildcard expansion.
 *
 * Use when the needed key is a single concrete grant. The page gate is the
 * case this exists for: `page.requiredPermissionKey` is always one explicit
 * key from `auth_permission.key`, so prefix-walking is dead work there.
 *
 * For wildcard-aware checks — where a `users.*` grant must satisfy a
 * `users.view` requirement — use `hasPermission` instead.
 */
export function hasExactPermission(
  userPerms: PermissionString[],
  needed: PermissionString
): boolean {
  return userPerms.includes(needed);
}
```

#### File 2 — `services/page-service.ts`

**Imports, line 5 — before:**

```ts
import { hasPermission } from '@/data/dto-helpers';
```

**after:**

```ts
import { hasExactPermission, hasPermission } from '@/data/dto-helpers';
```

`hasPermission` stays — `getVisiblePagesForUser` still uses it at line ~124. `getUserPermissions` is already imported at line 4. `can` stays imported — still used by `getPageRbacCapabilities`.

**Gate step 3, lines 74-83 — before:**

```ts
  // 3. Permission check. `user` is already non-null from step 1, so use
  //    `can(userId, key)` rather than `requirePermission(key)` — the latter
  //    re-fetches the session we already hold (permission-service.ts:14).
  if (page.requiredPermissionKey) {
    const key = page.requiredPermissionKey as PermissionString;
    const allowed = await can(user.id, key);
    if (!allowed) {
      throw new Error(`Forbidden: missing permission "${key}"`);
    }
  }
```

**after:**

```ts
  // 3. Permission check. Exact key match — `page.requiredPermissionKey` is a
  //    single concrete key, so no wildcard expansion is needed. Calls
  //    `hasExactPermission` directly rather than `can()`, because `can()`
  //    delegates to the wildcard-aware `hasPermission`
  //    (permission-service.ts:33). `getUserPermissions` is cache()-wrapped
  //    and already loaded for the sidebar, so this costs no extra query.
  if (page.requiredPermissionKey) {
    const key = page.requiredPermissionKey as PermissionString;
    const perms = await getUserPermissions(user.id);
    if (!hasExactPermission(perms, key)) {
      throw new Error(`Forbidden: missing permission "${key}"`);
    }
  }
```

Also update the JSDoc line 50, `3. Permission check via `can(user.id, key)`.` → `3. Permission check via exact key match.`

#### File 3 — `lib/auth/permissions-seed.ts` (option (b) only)

Closes the 2-page regression. **Before, lines 152-165:**

```ts
  admin: [
    'users.*', 'bookings.*', 'settings.*',
    'reports.view', 'customers.view',
    'profile.view', 'profile.update',
    'admin.access', 'rbac.*', 'pages.admin.*',
  ],
  'super-admin': [
    // super-admin has all admin permissions PLUS future system permissions
    'users.*', 'bookings.*', 'settings.*',
    'reports.view', 'customers.view',
    'profile.view', 'profile.update',
    'admin.access', 'staff.access', 'rbac.*',
    'pages.admin.*', 'pages.staff',
  ],
```

**After** — two keys added to each list:

```ts
  admin: [
    'users.*', 'bookings.*', 'settings.*',
    'reports.view', 'customers.view',
    'profile.view', 'profile.update',
    'admin.access', 'rbac.*', 'pages.admin.*',
    // Explicit grants for pages the gate now matches exactly.
    'bookings.create', 'pages.admin.profile',
  ],
  'super-admin': [
    // super-admin has all admin permissions PLUS future system permissions
    'users.*', 'bookings.*', 'settings.*',
    'reports.view', 'customers.view',
    'profile.view', 'profile.update',
    'admin.access', 'staff.access', 'rbac.*',
    'pages.admin.*', 'pages.staff',
    // Explicit grants for pages the gate now matches exactly.
    'bookings.create', 'pages.admin.profile',
  ],
```

Then re-seed so the `auth_role_permission` rows exist. Both keys already exist as `auth_permission` rows, so only the join rows are added — no schema change, no Prisma migration.

**Note the ordering trap:** if option (b) is chosen, seed **before** deploying the code change, or admins hit `/forbidden` on those two pages in the window between.

### Addendum steps

- [x] A1. `data/dto-helpers.ts` — add `hasExactPermission` next to `hasPermission`, with a JSDoc stating when to use each.
- [x] A2. `services/page-service.ts` — gate step 3 uses `getUserPermissions` + `hasExactPermission`; `can` and `hasPermission` both stay imported (still used at lines ~115 and ~147).
- [x] A2b. **Decided: leave the sidebar as-is.** `getVisiblePagesForUser` (`services/page-service.ts:115`) keeps wildcard-aware `hasPermission`. Scope is the protected-layout gate only; the sidebar is a separate consumer and changing it would touch code outside this flow. Consequence recorded under Deviations.
- [x] A3. **Decided: option (a), accept the regression.** No seed edit, no re-seed, no DB change. `lib/auth/permissions-seed.ts` untouched.
- [x] A4. Re-verify: `tsc` clean for changed files, `eslint` clean, `hasPermission`'s other consumers confirmed untouched, MCP error gate green.

## Deviations

- **Two accepted consequences of exact matching in the gate.** Both follow from the A2b/A3 decisions to keep the change inside the protected-layout flow:

  1. **Administrator and Super Admin now get `/forbidden` on `/customer/checkout` and `/customer/profile`.** They held those only via `bookings.*` and `pages.admin.*`. Verified by querying every role × page pair for wildcard-only grants — these 4 combos (2 roles × 2 pages) are the complete list. No `/admin/*` page is affected; the Customer and Staff roles are unaffected. Fix if wanted later: add `bookings.create` and `pages.admin.profile` to both roles in `lib/auth/permissions-seed.ts` and re-seed.

  2. **The sidebar and the gate no longer share a predicate.** `getVisiblePagesForUser` (`services/page-service.ts:115`) still uses wildcard-aware `hasPermission`; the gate uses `hasExactPermission`. The comment at `services/page-service.ts:108-109` claims they cannot drift — that claim is now stale. Practical effect: an admin's sidebar can list `/customer/profile`, and clicking it lands on `/forbidden`. Limited to the same 2 pages above. Aligning the sidebar means editing a non-gate consumer, which is out of this task's scope.

- **Step 10 — process error during verification.** While checking whether the `tsc` errors in `lib/mock-data.ts` were pre-existing, I ran `git stash push --keep-index --include-untracked`, which reverted all four implemented files to HEAD. Recovered immediately with `git stash pop`; all four files verified restored (`can(user.id` present at `page-service.ts:79`, zero `matchGlob`/`scoreSpecificity`/`PageMatchDTO` hits, `denyRedirect` present at `layout.tsx:39`). No work lost. This violated the CLAUDE.md rule requiring destructive git operations to be announced first — recorded here rather than passed over.

- **Pre-existing `tsc` errors are unrelated and remain.** 9 errors in `lib/mock-data.ts` and `app/(protected)/customer/bookings/page.tsx`, all a `Court` / `sportTypeName` type mismatch. None of the four changed files appear in the error output. Not caused by, and not in scope for, this plan.

- **Behavioral checks not run.** The static gates all pass (`tsc` clean for changed files, `eslint` clean, `get_errors` → `configErrors: []` / `sessionErrors: []`, `SELECT 1` → `ok = 1`). The six-row behavioral table in Verification Strategy — allowed / missing-permission / unknown-path / missing-row / no-session — has **not** been executed. Drafted then removed a Playwright spec at `tests/protected-layout-deny-redirect.spec.ts` once the user opted to verify manually. Outstanding.
