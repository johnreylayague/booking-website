# Refactor `requirePageAccess` to Match the DAL Pattern

## Objective

Refactor `data/page-dto.ts:requirePageAccess` so that:

1. The check order is **session first, then permission** (per the user's instruction).
2. The structure matches other DTOs in the project, which use the `await requirePermission(key)` pattern as the gate.
3. The function reads as a clean DAL function with an explicit session check, then an explicit permission check.

The return type stays `Promise<PageAccessResult>` for now (the only caller in `app/(protected)/layout.tsx` discards the return value, but other consumers may exist).

## Current Behavior

`data/page-dto.ts:226-290` runs in this order:

1. **`matchPage(pathname)`** — DB lookup for the page row.
2. If no match → `redirect(FORBIDDEN_PATH)`.
3. **`getSessionUserDTO()`** — session lookup.
4. **API-route branch** — if `match.page.routeType === 'API'`:
   - If no session → `redirect(FORBIDDEN_PATH)`.
   - Return `PageAccessResult` immediately.
5. **UI-route session check** — if no session → `redirect(loginRoute + callbackUrl)`.
6. **Permission check** — if `match.page.requiredPermissionKey` is set, fetch permissions and call `hasPermission(...)` directly.
7. If no permission → `redirect(FORBIDDEN_PATH)`.
8. Return `PageAccessResult`.

**Two violations of the project's DTO pattern:**

1. The permission check calls `getUserPermissions` + `hasPermission` directly, instead of the standard `requirePermission(key)` helper that every other DTO uses.
2. The session check and permission check are mixed with API/UI branching in a way that obscures the "session first, then permission" order.

The other DTOs (`data/booking-dto.ts`, `data/availability-dto.ts`) all start with `await requirePermission(KEYS.xxx)` and don't manually orchestrate session vs permission.

## Approach

### Target structure

```ts
export async function requirePageAccess(pathname: string): Promise<PageAccessResult> {
  // 1. Page match (data lookup — required to know the page's required permission)
  const match = await matchPage(pathname);
  if (!match) {
    redirect(FORBIDDEN_PATH);
  }

  // 2. Session check (first per the project's "session before permission" pattern)
  const user = await getSessionUserDTO();
  if (!user) {
    if (match.page.routeType === 'UI') {
      const loginRoute = loginRouteFor(pathname);
      redirect(`${loginRoute}?callbackUrl=${encodeURIComponent(pathname)}`);
    }
    // API route: handler is responsible for its own auth; here we fail closed.
    redirect(FORBIDDEN_PATH);
  }

  // 3. Permission check (matches other DTOs' "await requirePermission(key)" pattern)
  if (match.page.requiredPermissionKey) {
    await requirePermission(match.page.requiredPermissionKey as PermissionString);
  }

  return {
    session: user,
    page: {
      pathPattern: match.page.pathPattern,
      requiredPermissionId: match.page.requiredPermissionId,
      requiredPermissionKey: match.page.requiredPermissionKey,
      routeType: match.page.routeType,
    },
    isPatternMatch: match.isPatternMatch,
  };
}
```

### Why this structure

1. **Session check is the second step** (after data lookup). The data lookup is necessary to know which permission key to check, so it must come first. Once we have the page DTO, session and permission are checked in clear order.
2. **Permission check uses `requirePermission` helper** — matches `data/booking-dto.ts:getAdminBookingsDTO`, `data/availability-dto.ts:getCourtsDTO`, etc.
3. **API branch is simpler** — no separate `return`; both UI and API just redirect when the check fails. The behavior is preserved (API: no session → /forbidden; UI: no session → login).
4. **No direct calls to `getUserPermissions` + `hasPermission`** for the permission gate — `requirePermission` handles that internally.

## Affected Files

| File | Change |
|---|---|
| `data/page-dto.ts` | Refactor `requirePageAccess` (lines 226-290) — simplify control flow, use `requirePermission` helper, add explicit comments |

## Steps

- [ ] 1. Refactor `requirePageAccess` in `data/page-dto.ts`:
   - Move the session check into a single `if (!user) { ... }` block that handles UI vs API in one place
   - Replace the manual `getUserPermissions` + `hasPermission` block with a single `await requirePermission(...)` call
   - Add comments matching the project's "session before permission" convention
- [ ] 2. Verify with `npx tsc --noEmit` and `npm run lint` (filtered for refactored files).
- [ ] 3. Run MCP error gate (`get_errors` + `test_connection` + `SELECT 1`).
- [ ] 4. Live smoke: log in as admin → `/admin/courts` 200; log out → `/admin/courts` 307 to login; log in as customer → `/admin/courts` 307 to `/forbidden`.

## Risks

- **Behavior preserved.** Same redirects, same return shape. The only structural change is the order of `if (!user)` checks and the replacement of the manual permission check with the `requirePermission` helper.

- **The `PageAccessResult.return.session` field is still typed as `NonNullable<...>`**. After the refactor, the function returns `user` which is now strictly checked (TS narrows it to non-null after the `if (!user) redirect()`). The type assertion is fine.

- **The `getUserPermissions` import stays** because `getVisiblePagesForUser` (line 299) still uses it directly. Don't remove it.

- **Out of scope: changing the return type to `void`**. The layout discards the return, but a future caller might use it. Leave as-is.

- **Out of scope: extracting `requirePageAccess` to `lib/auth/`** (the gate-vs-DAL discussion from the previous turn). The user did not ask for that move; they asked for the structure to follow the DAL pattern. Keeping it in `data/page-dto.ts` since `matchPage` is a DAL function and the gate wraps it.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 errors in refactored files.
2. **Lint** — `npm run lint` returns 0 new warnings.
3. **Strict grep** — `grep "hasPermission" data/page-dto.ts` should now show only the call inside `getVisiblePagesForUser` (not in `requirePageAccess`).
4. **MCP error gate** — `get_errors` empty, `test_connection` healthy, `SELECT 1` returns 1.
5. **Live smoke**:
   - Logged out → `GET /admin/courts` → 307 to `/auth/admin/login?callbackUrl=/admin/courts`
   - Logged in as customer → `GET /admin/courts` → 307 to `/forbidden`
   - Logged in as admin → `GET /admin/courts` → 200
6. **Behavior parity** — no visible change; same redirects, same return shape.

## Deviations

- The plan keeps `requirePageAccess` in `data/page-dto.ts` even though it's arguably a gate (it `redirect()`s). The user did not ask to move it; this refactor only changes the structure, not the location.
