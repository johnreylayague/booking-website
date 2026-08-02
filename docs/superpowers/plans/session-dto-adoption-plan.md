# Session DTO Adoption

## Objective

Two related changes to align the auth flow with the DAL/DTO pattern:

1. **Hide `getCurrentSession` from callers.** It stays as the low-level better-auth call inside `data/auth.ts`, but only `getSessionUserDTO` (and `requireAuth` via the DTO) is allowed to use it. Every other source file must call `getSessionUserDTO` (or `requireAuth` which returns the DTO) to check the session or get the current user.
2. **Add `requireAuth()` to the top of every protected action** — 5 action files currently have no session check or use an inline `auth.api.getSession` that bypasses the DAL.

After this refactor, `getCurrentSession` is private to `data/auth.ts` (only the `getSessionUserDTO` wrapper inside that file calls it). `getSessionUserDTO` becomes the primary DAL accessor for "who is the current user." `requireAuth` is the action-layer gate that returns the DTO.

## Current Behavior

### Claim 1 — `getCurrentSession` direct callers (8 source files)

| File | Line | Uses | DTO works? |
|---|---|---|---|
| `app/layout.tsx` | 37 | `session?.user.id` (for `getUserPermissions`) | ✅ |
| `data/page-dto.ts` | 317 | `session.user.id` (in `requirePageAccess`) | ✅ |
| `data/booking-dto.ts` | 52 | `session.user.id` (in `createBooking`) | ✅ |
| `data/booking-dto.ts` | 197 | `session?.user` (null check, in `getAdminDashboardData`) | ✅ |
| `data/availability-dto.ts` | 8 | `session?.user` (null check, in `requireAdmin`) | ✅ |
| `lib/actions/auth-actions.ts` | 238 | returns session, then `requirePermission` uses `session.user.id` | ⚠️ Refactor `requireAuth` to return DTO |
| `app/(protected)/customer/layout.tsx` | 15 | passes to `<Navbar user={session}>` | ⚠️ Navbar's prop type is `BetterAuthSessionResponse` |
| `app/(protected)/admin/layout.tsx` | 14 | `session?.user.{name,email,id}` | ✅ |
| `app/(protected)/admin/pages/page.tsx` | 10 | `session.user.id` | ✅ |

### Claim 2 — Action files missing session check (5)

| File | Action | Has check? | Type |
|---|---|---|---|
| `lib/actions/admin-actions.ts` | `getAdminDashboardDataAction` | ❌ | Read (DAL filters) |
| `lib/actions/admin-bookings-actions.ts` | `getAdminBookingsAction` | ❌ | Read (DAL filters) |
| `lib/actions/availability-actions.ts` | `toggleBlockedSlotAction` | ❌ | **Mutation** |
| `lib/actions/court-actions.ts` | `addCourt`, `updateCourt`, `deleteCourt` | ❌ | **Mutations** |
| `lib/actions/profile-actions.ts` | `saveProfile` | ⚠️ Inline `auth.api.getSession` bypasses DAL | Mutation |
| `lib/actions/rbac/action-utils.ts` | N/A | — | Helpers, no `'use server'` (not an action file) |

The rbac/* action files are fine — all use `requirePermission`.

## Approach

### Part A — Swap to `getSessionUserDTO` (10 files)

For each caller above, replace `const session = await getCurrentSession(); ... session.user.id` with `const user = await getSessionUserDTO(); ... user.id`. The slim DTO has `id`, `email`, `name` — that's all callers use.

### Part B — Refactor `requireAuth` to return DTO

```ts
// Before
export async function requireAuth() {
  const session = await getCurrentSession();
  if (!session?.user) {
    redirect('/auth/login');
  }
  return session;  // full better-auth response
}

// After
export async function requireAuth(): Promise<SessionUserDTO> {
  const user = await getSessionUserDTO();
  if (!user) {
    redirect('/auth/login');
  }
  return user;
}
```

`requirePermission(perm)` then uses `user.id` instead of `session.user.id`. The TypeScript return type change is a behavioral signal to callers.

### Part C — Refactor `Navbar` prop type

Change `components/shared/navbar.tsx`:

```ts
// Before
type BetterAuthSessionResponse = Awaited<ReturnType<typeof auth.api.getSession>>;
interface NavbarProps {
  user: BetterAuthSessionResponse;
  userKind: UserKind;
}
export async function Navbar({ user, userKind }: NavbarProps) {
  const sessionUser = user?.user ?? null;
  // ...
}

// After
import type { SessionUserDTO } from '@/data/auth';
interface NavbarProps {
  user: SessionUserDTO | null;
  userKind: UserKind;
}
export async function Navbar({ user, userKind }: NavbarProps) {
  // user is already a SessionUserDTO; use directly
  // ...
}
```

This tightens the type to match what Navbar actually uses (`user?.user` is being unwrapped from the session response — the prop was typed too broadly).

### Part D — Add `requireAuth()` at the top of 5 action files

For each unprotected action, add `await requireAuth()` as the first line in the function body:

```ts
// Before
export async function addCourt(formData: FormData): Promise<CourtFormState> {
  const rawData = { ... };
  // ... 100 lines of business logic
}

// After
export async function addCourt(formData: FormData): Promise<CourtFormState> {
  await requireAuth();  // <-- first line
  const rawData = { ... };
  // ... unchanged
}
```

For `profile-actions.ts`, replace the inline `auth.api.getSession(...)` with `requireAuth()`.

## Affected Files

### Part A — DAL swaps (5 files)
- `data/page-dto.ts` — `requirePageAccess`
- `data/booking-dto.ts` — `createBooking`, `getAdminDashboardData`
- `data/availability-dto.ts` — `requireAdmin`
- `app/layout.tsx` — `RootLayout`
- `app/(protected)/admin/layout.tsx` — `AdminLayout`
- `app/(protected)/admin/pages/page.tsx` — `AdminPagesPage`

### Part B — `requireAuth` refactor (1 file)
- `lib/actions/auth-actions.ts` — `requireAuth` returns DTO, `requirePermission` uses DTO

### Part C — Navbar refactor (2 files)
- `components/shared/navbar.tsx` — prop type
- `app/(protected)/customer/layout.tsx` — passes DTO instead of full session

### Part D — Add `requireAuth` to 5 action files
- `lib/actions/admin-actions.ts` — `getAdminDashboardDataAction`
- `lib/actions/admin-bookings-actions.ts` — `getAdminBookingsAction`
- `lib/actions/availability-actions.ts` — `toggleBlockedSlotAction` (mutation)
- `lib/actions/court-actions.ts` — `addCourt`, `updateCourt`, `deleteCourt` (mutations)
- `lib/actions/profile-actions.ts` — `saveProfile` (replace inline session check with `requireAuth()`)

## Steps

- [ ] 1. Refactor `lib/actions/auth-actions.ts`: `requireAuth` returns DTO; `requirePermission` uses DTO.id; remove the now-unused `redirect` and `FORBIDDEN_PATH` re-imports if any.
- [ ] 2. Update `data/page-dto.ts` `requirePageAccess` to use DTO.
- [ ] 3. Update `data/booking-dto.ts` `createBooking` and `getAdminDashboardData` to use DTO.
- [ ] 4. Update `data/availability-dto.ts` `requireAdmin` to use DTO.
- [ ] 5. Update `app/layout.tsx` `RootLayout` to use DTO.
- [ ] 6. Update `app/(protected)/admin/layout.tsx` to use DTO.
- [ ] 7. Update `app/(protected)/admin/pages/page.tsx` to use DTO.
- [ ] 8. Refactor `components/shared/navbar.tsx` prop type to `SessionUserDTO | null`.
- [ ] 9. Update `app/(protected)/customer/layout.tsx` to pass DTO.
- [ ] 10. Add `await requireAuth()` to `lib/actions/admin-actions.ts`.
- [ ] 11. Add `await requireAuth()` to `lib/actions/admin-bookings-actions.ts`.
- [ ] 12. Add `await requireAuth()` to `lib/actions/availability-actions.ts` (`toggleBlockedSlotAction` only — the read actions already gate via DAL).
- [ ] 13. Add `await requireAuth()` to `lib/actions/court-actions.ts` (all 3 mutations).
- [ ] 14. Replace inline `auth.api.getSession(...)` with `requireAuth()` in `lib/actions/profile-actions.ts`.
- [ ] 15. Run `npx tsc --noEmit` and `npm run lint`.
- [ ] 16. Run MCP error gate: `get_errors` + `test_connection` + `SELECT 1` — all must be clean.
- [ ] 17. Live smoke: log in as admin, exercise mutations (`addCourt`, `toggleBlockedSlotAction`), and pages (`/admin/pages`, `/admin/courts`, `/customer/profile`).

## Risks

- **`requireAuth` return-type change is a breaking change for callers.** Every action that currently uses `await requireAuth()` and reads session fields (currently just `lib/actions/rbac/*` via `requirePermission`) will see the type change. The rbac files use `requirePermission(perm)` which returns the session and uses `session.user.id` — that needs to change to use the DTO. Mitigation: `requirePermission` continues to return the DTO, and `session.user.id` becomes `user.id`. The rbac files don't directly use the return value beyond passing to `requirePermission`, so the impact is limited to the chain inside `lib/actions/auth-actions.ts`.

- **Navbar type tightening changes the contract.** The component's prop type changes from `BetterAuthSessionResponse` to `SessionUserDTO | null`. If any caller passes a non-DTO object, tsc will fail. Mitigation: there's only one caller (`app/(protected)/customer/layout.tsx`); update in lockstep.

- **`requireAuth()` in mutations does extra DB calls.** The DAL already checks session for mutations. Adding `requireAuth()` at the action layer is a redundant call. However, `requireAuth()` is the cached DTO call (5-second request-scoped cache via React's `cache()`), and the DAL session check is also cached, so the second call is a no-op fetch — but only because of `cache()`. Mitigation: if `cache()` is removed from either in the future, this becomes a real cost. Documented in the plan; not addressed here.

- **`app/layout.tsx` is the root layout — runs on every page including public ones.** A session check at the top of `RootLayout` would redirect public traffic. The current code only fetches permissions IF a session exists (line 40-42) — it doesn't redirect. This is intentional for marketing pages. The change to DTO doesn't change this; the swap is just a type change. No regression.

- **`profile-actions.ts` is a customer-facing action** but `addCourt`/`updateCourt`/`deleteCourt` are admin mutations. The user's plan covers both. Adding `requireAuth()` to all of them is correct — even though the protected layout already gates them, the action layer is defense-in-depth.

- **Pre-existing `app/forbidden/page.tsx:21` broken `/auth/login` link** — not in scope; flagged in earlier plans.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 errors. (Pre-existing errors in `lib/mock-data.ts` and `app/(protected)/customer/bookings/page.tsx` filtered out — unrelated.)
2. **Lint** — `npm run lint` returns 0 new errors in refactored files.
3. **Grep** — `grep -rn "getCurrentSession" data/ app/ lib/actions/ components/` returns 0 matches **outside `data/auth.ts`**. The function is private to that file; only `getSessionUserDTO` inside it is allowed to call `getCurrentSession`. If the grep finds a match in any other file, the refactor is incomplete.
4. **Grep** — `grep -rn "auth.api.getSession" data/ lib/actions/ app/ components/` returns 0 matches. Any inline call to better-auth's session API should be replaced with `getSessionUserDTO` (for read) or `requireAuth` (for action-layer gates).
5. **MCP error gate** — `mcp__next-devtools get_errors` returns `configErrors: []` AND `sessionErrors: []`. Plus `mcp__mysql__test_connection` + `SELECT 1` clean.
6. **Live smoke**:
   - Logged out → `/admin/courts` → 307 to `/auth/admin/login?callbackUrl=/admin/courts`
   - Logged out → `/customer/profile` → 307 to `/auth/customer/login?callbackUrl=/customer/profile`
   - Logged in admin → `/admin/pages` → 200, page renders, sidebar visible
   - Logged in admin → `/admin/courts` → 200, can submit `addCourt` form (mutation succeeds)
   - Logged in customer → `/customer/profile` → 200, Navbar shows user name and email from DTO

## Deviations

(empty until implementation begins)
