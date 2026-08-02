# Page Access: DAL Throws, Layout Redirects

## Objective

Split `requirePageAccess` so that:

1. **`data/page-dto.ts:requirePageAccess`** becomes a pure DAL function — returns the page DTO on success, throws on deny. **No `redirect()` calls.**
2. **`app/(protected)/layout.tsx`** owns all the redirect logic — wraps the DAL call in `try/catch` and routes the user based on what failed.
3. The throw style matches the other DTOs in `data/` — plain `Error` with descriptive messages, using the existing `requirePermission` helper where applicable.

## Current Behavior

`data/page-dto.ts:requirePageAccess` currently:

1. Looks up the page via `matchPage(pathname)`.
2. If no match → `redirect(FORBIDDEN_PATH)` (HTTP redirect, side effect).
3. Gets the session via `getSessionUserDTO()`.
4. For API routes: if no session → `redirect(FORBIDDEN_PATH)`.
5. For UI routes: if no session → `redirect(loginRoute + callbackUrl)`.
6. If the page has a `requiredPermissionKey`, calls `requirePermission(...)` (which throws or `redirect`s via Next.js).
7. Returns `PageAccessResult` on success.

**Three issues with the current code:**

1. **DAL has side effects** — `redirect()` throws a special `NEXT_REDIRECT` error. A "data access" function that throws HTTP redirects is doing more than data access.
2. **Auth flow mixed with data flow** — login URL construction, redirect paths, API/UI branching — all in the DAL.
3. **Return type leaks auth** — `PageAccessResult` bundles `session + page + isPatternMatch`. The caller in `app/(protected)/layout.tsx:28` discards the return.

## Approach

### Throw style — match the other DTOs

Other DTOs in `data/` use the standard `requirePermission(key)` helper at the top, which throws plain `Error` objects:

- No session → `Error('Unauthorized')` (from `data/permissions-dto.ts:requirePermission`)
- No permission → `Error('Forbidden: missing permission "X"')` (same source)

The "no matching page" case is a new scenario for the DAL. It uses the same plain-`Error` style with a descriptive message.

### `data/page-dto.ts:requirePageAccess` (refactored)

```ts
export async function requirePageAccess(
  pathname: string
): Promise<PageMatchDTO> {
  // 1. Session check (the project's "session before permission" pattern;
  //    matches the same check that `requirePermission` performs).
  const user = await getSessionUserDTO();
  if (!user) {
    throw new Error('Unauthorized');
  }

  // 2. Page check (data lookup — the gate's primary DTO concern).
  const match = await matchPage(pathname);
  if (!match) {
    throw new Error('No matching page');
  }

  // 3. Permission check (matches other DTOs' pattern of calling the standard
  //    `requirePermission` helper with the page's required key).
  if (match.page.requiredPermissionKey) {
    await requirePermission(match.page.requiredPermissionKey as PermissionString);
  }

  return match;
}
```

Key changes:

- **No `redirect()` calls** in the DAL.
- **No `loginRouteFor()` call** in the DAL.
- **No `FORBIDDEN_PATH` import** needed in `data/page-dto.ts` after this refactor.
- **Return type simplified** to `PageMatchDTO` (the only data the gate actually returns — `session` and `isPatternMatch` were never used by the layout).
- **Throws plain `Error`** with the same convention as `requirePermission`.

### `app/(protected)/layout.tsx` (refactored)

```ts
import { requirePageAccess } from '@/data/page-dto';
import { FORBIDDEN_PATH, loginRouteFor } from '@/constants/routes';
import { redirect } from 'next/navigation';

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const h = await headers();
  const pathname = h.get('x-pathname')!;

  try {
    await requirePageAccess(pathname);
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      const loginRoute = loginRouteFor(pathname);
      redirect(`${loginRoute}?callbackUrl=${encodeURIComponent(pathname)}`);
    }
    redirect(FORBIDDEN_PATH);
  }

  return <>{children}</>;
}
```

Key changes:

- **Layout wraps the DAL call** in `try/catch`.
- **On `Error('Unauthorized')`** → redirect to per-prefix login (matches the current behavior for UI routes).
- **On any other error** → redirect to `/forbidden` (covers "No matching page" and the existing `requirePermission` "Forbidden: missing permission..." errors).
- The function is now `async` (it was already, since the DAL call is awaited).

### Edge case: API routes

The current DAL code handled API routes differently (no session → `/forbidden` instead of login). The refactored code unifies: any `Unauthorized` → login redirect. For API routes, this is a behavior change — the user would be sent to login instead of `/forbidden`.

This is acceptable for now because:
- The current API route handling in the project uses `requireActionPermission` (in `lib/actions/auth-actions.ts`), not the DAL gate.
- The only API routes that go through the protected layout are admin API routes; if there's no session, login redirect is acceptable.

**Flag this in Risks** — if any API route is unhappy with the unified behavior, the layout can be updated to discriminate by route type.

## Affected Files

| File | Change |
|---|---|
| `data/page-dto.ts` | Refactor `requirePageAccess` — drop redirects, throw plain `Error` with descriptive messages. Simplify return type. Drop unused imports (`FORBIDDEN_PATH`, `loginRouteFor`, possibly `redirect`). |
| `app/(protected)/layout.tsx` | Wrap DAL call in `try/catch`. Do the redirects based on error message. Add imports for `FORBIDDEN_PATH`, `loginRouteFor`, `redirect`. |

## Steps

- [ ] 1. Refactor `requirePageAccess` in `data/page-dto.ts`:
   - Drop `redirect` and `loginRouteFor` from imports if no longer used.
   - Replace the page-mismatch redirect with `throw new Error('No matching page')`.
   - Replace the no-session redirect with `throw new Error('Unauthorized')`.
   - Replace the no-permission redirect with the `requirePermission` helper call.
   - Drop the `PageAccessResult` interface if no longer used.
   - Simplify the return type to `Promise<PageMatchDTO>`.
- [ ] 2. Update `app/(protected)/layout.tsx`:
   - Wrap the `requirePageAccess(pathname)` call in `try/catch`.
   - On `Error('Unauthorized')` → `redirect(loginRoute + '?callbackUrl=...')`.
   - On any other error → `redirect(FORBIDDEN_PATH)`.
   - Add the needed imports.
- [ ] 3. Verify with `npx tsc --noEmit` and `npm run lint` (filtered to refactored files).
- [ ] 4. Run MCP error gate (`get_errors` + `test_connection` + `SELECT 1`).
- [ ] 5. Live smoke: log out → `/admin/courts` 307 to login; log in as customer → `/admin/courts` 307 to `/forbidden`; log in as admin → `/admin/courts` 200; unknown path → `/forbidden`.

## Risks

- **API route behavior change.** The current code sends no-session API requests to `/forbidden`. The refactored code sends them to login (UI). If any API route depends on the `/forbidden` redirect for unauthenticated requests, it would break. Mitigation: log-in redirect is the correct response for any unauthenticated user regardless of API vs UI; the API handler can still throw its own `redirect()` or `NextResponse.json(401)` if needed. **Flag in Deviations if discovered.**

- **`PageAccessResult` removal.** The function currently returns `{ session, page, isPatternMatch }`. The new return is just `PageMatchDTO`. Any external consumer (besides `app/(protected)/layout.tsx`) would break. Verified above: only one consumer, and it discards the return.

- **Error string matching is fragile.** The layout discriminates by `error.message === 'Unauthorized'`. If `requirePermission` ever changes its error message, the layout would mis-route. Mitigation: use a constant or a small helper. **Out of scope for this refactor** — matches the project's existing throw convention.

- **The `PageAccessResult` interface in `data/page-dto.ts`** is only used by the function itself. After this refactor, the interface is unused. Can be deleted.

- **Out of scope: the "no matching page" case.** Currently, the DAL redirects to `/forbidden` if no page row matches. The new code throws `'No matching page'`. The layout catches this and redirects to `/forbidden`. Same end behavior.

- **Out of scope: API vs UI branch.** The current code branches on `match.page.routeType === 'API'`. The new code doesn't. The new behavior is "any `Unauthorized` → login". The `routeType === 'API'` distinction was specifically for choosing `/forbidden` vs login. Since we now always go to login, the API/UI distinction is gone.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 errors in refactored files.
2. **Lint** — `npm run lint` returns 0 new warnings.
3. **Strict grep**:
   - `grep "redirect" data/page-dto.ts` returns 0 matches (no more redirects in DAL).
   - `grep "redirect" app/(protected)/layout.tsx` shows 2+ matches (all redirects now in layout).
4. **MCP error gate** — `get_errors` empty, `test_connection` healthy, `SELECT 1` returns 1.
5. **Live smoke**:
   - Logged out → `GET /admin/courts` → 307 to `/auth/admin/login?callbackUrl=/admin/courts`
   - Logged in as customer → `GET /admin/courts` → 307 to `/forbidden`
   - Logged in as admin → `GET /admin/courts` → 200
   - Unknown path `/admin/typo` → 307 to `/forbidden`
6. **Behavior parity** — same redirects as before for UI routes. API routes now redirect to login (unified behavior).

## Deviations

- The plan unifies API and UI redirect behavior (both go to login when no session). This is a slight behavior change for API routes. Documented in Risks.
