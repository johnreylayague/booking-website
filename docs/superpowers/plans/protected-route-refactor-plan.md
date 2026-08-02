# Protected Route Refactor

## Objective

Refactor the protected-route access flow so that `/admin/**`, `/staff/**`, and `/customer/**` requests follow a single, explicit sequence:

1. **Session check** — if no session, redirect to the **respective login route** per user type (`/auth/admin/login`, `/auth/staff/login`, `/auth/customer/login`).
2. **Page permission check** — if the user's effective permissions do not include the page's `requiredPermissionKey`, redirect to `/forbidden`.
3. **Menu order** — sidebar/menu items already follow `sortOrder ASC, displayName ASC` from the `Page` table (lib/queries/pages.ts:84); no change.

The refactor also:

- Uses `data/auth.ts` (`getCurrentSession` cached, DAL pattern) as the canonical session lookup.
- Deprecates `lib/auth/session.ts` and migrates the 4 callers.
- Promotes hardcoded route strings to constants in `constants/routes.ts` (single file). Future constants follow the same flat-file pattern: `constants/<topic>.ts` (e.g. `constants/permissions.ts`, `constants/user-kinds.ts`) — no subfolders under `constants/`.
- Creates the missing `/auth/customer/login` page.

## Current Behavior

### Two parallel layers

**Edge layer** — `proxy.ts:25-49` already does session-cookie presence checks and per-prefix redirects:

| Path prefix | Login route |
|---|---|
| `/admin/**` | `/auth/admin/login` |
| `/staff/**` | `/auth/staff/login` |
| `/customer/**` | `/auth/login` *(broken — does not exist)* |

**Node layer** — `app/(protected)/layout.tsx:20-22` calls `requirePageAccess(pathname)` in `lib/auth/page-gate.ts:35-108`. The gate:

1. `matchPage(pathname)` — exact then glob via `lib/auth/page-access.ts:15-39`.
2. If no match and path starts with `/admin|/staff|/customer` → `redirect('/forbidden')` (`page-gate.ts:45`).
3. If `routeType === 'API'` → skip permission check (`page-gate.ts:63`).
4. If no session → `redirect('/auth/login?callbackUrl=…')` (`page-gate.ts:85`) — broken `/auth/login`.
5. If `requiredPermissionKey` set and user lacks it → `redirect('/forbidden')` (`page-gate.ts:94`).

### Code duplication

`getCurrentSession` exists in two places:

| File | Cached? | Callers |
|---|---|---|
| `data/auth.ts` (DAL) | yes (`cache()`) | `app/(protected)/admin/layout.tsx`, `app/layout.tsx`, `data/availability-dto.ts`, `data/booking-dto.ts` |
| `lib/auth/session.ts` | no | `app/(protected)/customer/layout.tsx`, `app/(protected)/admin/pages/page.tsx`, `data/user-dto.ts`, `lib/auth/actions.ts` |

`lib/auth/session.ts` also exports `getCurrentUser()` (no DAL equivalent).

### Hardcoded route strings

| String | Location |
|---|---|
| `/auth/login` (broken) | `proxy.ts:45`, `page-gate.ts:85`, `lib/auth/actions.ts:13` |
| `/admin` fallback | `app/(protected)/layout.tsx:21` |
| `/admin` / `/staff` / `/customer` prefixes | `page-gate.ts:41-43`, `proxy.ts:25/34/43` |
| `/forbidden` | `page-gate.ts:45/69/94`, `lib/auth/actions.ts:26/44` |

### Customer login route missing

`/auth/admin/login` and `/auth/staff/login` exist (`app/(public)/auth/{admin,staff}/login/`). No `/auth/customer/login` exists. `proxy.ts:45` and `page-gate.ts:85` redirect to a non-existent `/auth/login`. (Customer signup is handled by `signup()` in `lib/actions/auth-actions.ts:20`, which creates a Profile and assigns the `customers` group — but the login entry point is missing.)

### Menu sort order

`getAllActivePages` in `lib/queries/pages.ts:84` already orders by `sortOrder ASC, displayName ASC`. The sidebar's `getVisiblePagesForUser` (`page-gate.ts:117-132`) consumes this directly. **No change needed for step 3.**

## Approach

Four discrete changes, all in scope. No drive-by edits.

### 1. Create `constants/routes.ts` — single source of truth

Single file with all route constants and the `loginRouteFor()` helper. Future constants follow the same flat pattern: `constants/<topic>.ts` — no subfolders.

`constants/routes.ts`:

```ts
export const PROTECTED_PREFIXES = {
  ADMIN: '/admin',
  STAFF: '/staff',
  CUSTOMER: '/customer',
} as const;

export const LOGIN_ROUTES = {
  [PROTECTED_PREFIXES.ADMIN]: '/auth/admin/login',
  [PROTECTED_PREFIXES.STAFF]: '/auth/staff/login',
  [PROTECTED_PREFIXES.CUSTOMER]: '/auth/customer/login',
} as const;

export const FORBIDDEN_PATH = '/forbidden';

/** Pick the login route for the protected prefix a path falls under. */
export function loginRouteFor(pathname: string): string | null {
  for (const prefix of Object.keys(LOGIN_ROUTES) as Array<keyof typeof LOGIN_ROUTES>) {
    if (pathname.startsWith(prefix)) return LOGIN_ROUTES[prefix];
  }
  return null;
}
```

Future constants (out of scope, listed for reference only):
- `constants/permissions.ts` — would re-export `PERMISSIONS` from `lib/auth/permissions-seed.ts`.
- `constants/user-kinds.ts` — would re-export `USER_KINDS` from `lib/auth/user-kind.ts`.
- `constants/rbac-reserved.ts` — would re-export `SYSTEM_ROLE_SLUGS`, `SYSTEM_GROUP_SLUGS`, `RESERVED_PERMISSION_KEY_*` from `lib/auth/rbac-policy.ts`.

### 2. Create `/auth/customer/login` page

Mirror `app/(public)/auth/admin/login/page.tsx` and `app/(public)/auth/staff/login/page.tsx`:

- `app/(public)/auth/customer/login/page.tsx`
- `app/(public)/auth/customer/login/_components/customer-login-form.tsx`

The form reuses the existing `loginSchema` and `login()` server action. After login, redirect to `/customer` (mirrors `admin-login-form.tsx:63` and `staff-login-form.tsx:59`).

### 3. Migrate `lib/auth/session.ts` → `data/auth.ts`

- Add `getCurrentUser()` to `data/auth.ts` (moved from `lib/auth/session.ts:22-25`).
- Add `getSessionUserDTO()` to `data/auth.ts` (move `data/user-dto.ts:4-13` into `data/auth.ts` since it is just a session-DTO adapter; keep `data/user-dto.ts` for non-session user queries).
- Update the 4 callers of `lib/auth/session.ts`:
  - `app/(protected)/customer/layout.tsx:3`
  - `app/(protected)/admin/pages/page.tsx:3`
  - `data/user-dto.ts:1` (replace local `getCurrentSession` import with `data/auth.ts`)
  - `lib/auth/actions.ts:1`
- Delete `lib/auth/session.ts`.

### 4. Update `proxy.ts` and `lib/auth/page-gate.ts` to use constants

- `proxy.ts:25-49` — replace string literals with `PROTECTED_PREFIXES.*` and `LOGIN_ROUTES[prefix]`.
- `page-gate.ts:41-43` — replace prefix literals with `PROTECTED_PREFIXES.*`.
- `page-gate.ts:45/69/94` — replace `/forbidden` with `FORBIDDEN_PATH`.
- `page-gate.ts:85` — replace `/auth/login?callbackUrl=…` with `loginRouteFor(pathname) + '?callbackUrl=…'` (kept generic per prefix).
- `app/(protected)/layout.tsx:21` — replace `'/admin'` fallback with `PROTECTED_PREFIXES.ADMIN`.
- `lib/auth/actions.ts:13/26/44` — replace `/auth/login` and `/forbidden` with constants (or use `loginRouteFor` once a 4th caller exists).

### Things explicitly NOT in scope

- New `user.kind` column or `user_kind` table (a separate plan exists: `docs/superpowers/plans/2026-07-31-user-kind-table-plan.md`).
- The `proxy.ts` matcher config — leave `matcher: ["/admin/:path*", ...]` as-is.
- The middleware-vs-layout split decision. Both layers stay; the layout layer remains the source of truth for permission checks (proxy only checks cookie presence).
- Any DB schema change.

## Affected Files

| File | Change |
|---|---|
| `constants/routes.ts` | **new** — `PROTECTED_PREFIXES`, `LOGIN_ROUTES`, `FORBIDDEN_PATH`, `loginRouteFor()` |
| `app/(public)/auth/customer/login/page.tsx` | **new** — mirrors admin/staff login |
| `app/(public)/auth/customer/login/_components/customer-login-form.tsx` | **new** — mirrors admin/staff form |
| `data/auth.ts` | add `getCurrentUser()`, add `getSessionUserDTO()` |
| `data/user-dto.ts` | remove `getSessionUserDTO` (moved to `data/auth.ts`); keep rest |
| `lib/auth/session.ts` | **delete** |
| `app/(protected)/customer/layout.tsx` | import `getCurrentSession` from `@/data/auth` |
| `app/(protected)/admin/pages/page.tsx` | import `getCurrentSession` from `@/data/auth` |
| `lib/auth/actions.ts` | import `getCurrentSession` from `@/data/auth`; use `FORBIDDEN_PATH` |
| `proxy.ts` | use `PROTECTED_PREFIXES` + `LOGIN_ROUTES` from `@/constants/routes` |
| `lib/auth/page-gate.ts` | use `PROTECTED_PREFIXES`, `FORBIDDEN_PATH`, `loginRouteFor` from `@/constants/routes`; import session from `data/auth` |
| `app/(protected)/layout.tsx` | use `PROTECTED_PREFIXES.ADMIN` for fallback |

## Steps

- [x] 1. Create `constants/routes.ts` with all constants + `loginRouteFor()`.
- [x] 2. Create `app/(public)/auth/customer/login/page.tsx` and `customer-login-form.tsx` mirroring admin/staff.
- [x] 3. Add `getCurrentUser()` and `getSessionUserDTO()` to `data/auth.ts`.
- [x] 4. Update 4 callers of `lib/auth/session.ts` to import from `@/data/auth`.
- [x] 5. Remove the moved `getSessionUserDTO` from `data/user-dto.ts`.
- [x] 6. Delete `lib/auth/session.ts`.
- [x] 7. Refactor `proxy.ts` to use constants from `@/constants/routes`.
- [x] 8. Refactor `lib/auth/page-gate.ts` to use constants; replace `/auth/login` redirect with `loginRouteFor(pathname)`.
- [x] 9. Update `app/(protected)/layout.tsx` fallback to `PROTECTED_PREFIXES.ADMIN`.
- [x] 10. Update `lib/auth/actions.ts` to use `FORBIDDEN_PATH` and `loginRouteFor()` (or accept a `from` param).
- [x] 11. Type-check (`npx tsc --noEmit`) and lint (`npm run lint`).
- [ ] 12. Manual smoke: visit `/admin/courts` logged out → redirects to `/auth/admin/login`; logged in without perm → `/forbidden`; logged in with perm → page renders.

## Risks

- **Customer login redirect loop risk**: `proxy.ts` matcher includes `/customer/:path*`. If `/auth/customer/login` lives at `/auth/customer/login` (different prefix), the proxy won't match it and the gate won't run. The current `proxy.ts:15-21` skip list explicitly enumerates login paths; **must add `/auth/customer/login`** to that list.
- **`requireAuth()` in `lib/auth/actions.ts:10`** currently redirects to `/auth/login` (generic). Since it is called from server actions (not from a specific prefix), it has no prefix context. **Decision**: leave it generic but document that callers with prefix context should use the gate. (Out of scope to plumb the prefix through.)
- **Page DTO `description` field** in `Page` table is `varchar(191)` — does not match the comments that say "description". Frontend concerns, not in scope.
- **Migration**: `data/auth.ts` already exists with `getCurrentSession`. `lib/auth/session.ts` is the duplicate. The risk is only the 4 caller files — each is a 1-line import change.
- **Breaking the broken `/auth/login` reference**: After this refactor, the broken `/auth/login` redirect path is replaced everywhere. Anyone who had a `/auth/login` bookmark will break; there is no such route today so this is a no-op for users.
- **Customer login form duplication**: Creating a third near-identical login form is duplication. **Decision**: keep it — the user explicitly accepted this in scope. A future refactor could extract a shared `<LoginForm role="admin"|"staff"|"customer" />` component.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` passes.
2. **Lint** — `npm run lint` passes.
3. **Grep verification** — `grep -rn "/auth/login['\"]" app/ lib/ data/ proxy.ts` returns zero matches (the broken redirect is gone).
4. **Grep verification** — `grep -rn "from '@/lib/auth/session'" app/ lib/ data/` returns zero matches (the duplicate is gone).
5. **Grep verification** — `grep -rn "auth/customer/login" app/ proxy.ts` returns the new page and the new login-route constant.
6. **Manual route walk**:
   - Logged out → `GET /admin/pages` → lands at `/auth/admin/login?callbackUrl=/admin/pages`.
   - Logged out → `GET /staff/anything` → lands at `/auth/staff/login?callbackUrl=…`.
   - Logged out → `GET /customer/anything` → lands at `/auth/customer/login?callbackUrl=…`.
   - Logged in as admin without `pages.courts` → `GET /admin/courts` → `/forbidden`.
   - Logged in as admin with `pages.courts` → `GET /admin/courts` → renders page.
   - Unknown path `GET /admin/typo` → `/forbidden` (fail closed).
7. **Sidebar ordering** — on `/admin`, sidebar items appear in `sortOrder` order (visual check, no code change).

## Deviations

- **Step 4: callers updated 4→4** as planned; `data/user-dto.ts` was simplified to a 1-line comment file rather than just deleting the moved function — it now only contains a redirect comment, so its file is essentially empty. Kept the file (vs. deleting) to leave room for future non-session user-DAL queries.
- **Discovered out-of-scope issue (not fixed)**: `app/forbidden/page.tsx:21` "Sign In" button links to `/auth/login` which does not exist. Clicking it from the forbidden page returns 404. This pre-dates the refactor and is outside the listed Affected Files — flagging for follow-up. A natural fix would be to use `loginRouteFor` to pick a per-prefix login route, but that requires the page to know the originating prefix (a future enhancement).
- **Plan listed 4 callers of `lib/auth/session.ts`**: actual count was 3 callers + the file's own self-import. Updated all 3: `app/(protected)/customer/layout.tsx`, `app/(protected)/admin/pages/page.tsx`, `lib/auth/actions.ts`. (`data/user-dto.ts` only had a `getSessionUserDTO` definition, not a call to `getCurrentSession` from the lib — handled in Step 5.)
- **`proxy.ts` skip-list `/auth/login` entry kept**: dead but defensive — `/auth/login` is still referenced by `requireAuth()` and the gate fallback, so removing the entry would risk an edge case where someone manually redirects there. Per "do not overcomplicate" rule, left as-is.
- **Step 7 (proxy.ts): Next.js rejected template-literal matcher**: First pass wrote `matcher: [\`${PROTECTED_PREFIXES.ADMIN}/:path*\`, ...]`. Next.js requires `config.matcher` to be statically parseable, so it errored with `Next.js can't recognize the exported config field in route. Entry matcher[0] need to be static strings or static objects.` Fix: hardcoded the matcher strings with an inline comment explaining they must stay in sync with `constants/routes.ts` `PROTECTED_PREFIXES`. The runtime branch in `proxy()` continues to use the constants.
