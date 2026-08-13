# DTO Permission Gate

## Objective

Add a `requireDtoPermission(key)` helper in `data/permissions-dto.ts`. Each protected query DTO declares a key constant and calls the helper as the first line. Keys reuse the existing `PermissionString` type and `auth_permission.key` column.

Scope: **query DTOs only** (per the user's wording). Mutations are out of scope — they are already gated at the action layer by `requireAuth()` + `requirePermission()` in `lib/actions/auth-actions.ts`.

## Current Behavior

### What is already protected

| Layer | Where | Status |
|---|---|---|
| Route gate | `app/(protected)/layout.tsx` → `requirePageAccess` | ✅ checks `Page.requiredPermissionKey` |
| Action gate | `lib/actions/auth-actions.ts:requirePermission` | ✅ checks explicit key |
| DTO gate | (none) | ❌ no enforcement |

### DTO functions and current state

| DTO function | Currently checks? | Needs check? | Proposed key |
|---|---|---|---|
| `court-dto.ts:getCourtDTO` | No | No (public court info) | — |
| `review-dto.ts:getReviewsDTO` | No | No (public reviews) | — |
| `booking-dto.ts:getAvailableSlots` | No | No (public slot info) | — |
| `booking-dto.ts:getBookingDTO` | No | Yes (per-user) | `bookings.view` |
| `booking-dto.ts:getAdminDashboardData` | No | Yes (admin) | `bookings.*` |
| `booking-dto.ts:getAdminBookingsDTO` | No | Yes (admin) | `bookings.*` |
| `availability-dto.ts:getCourtsDTO` | Inline `requireAdmin()` (broken — only checks session, not perm) | Yes (admin) | `availability.*` |
| `availability-dto.ts:getBlockedSlotsDTO` | Inline `requireAdmin()` (broken) | Yes (admin) | `availability.*` |
| `page-dto.ts:getAllPages` | No | Yes (admin) | `pages.*` |
| `page-dto.ts:getPageByPath` | No | Internal helper — covered by `requirePageAccess` upstream | — |
| `page-dto.ts:getPageById` | No | Internal helper — covered upstream | — |
| `page-dto.ts:getAllActivePages` | No | Used by public sidebar; no perm check needed | — |
| `page-dto.ts:matchPage` / `scoreSpecificity` / `matchGlob` | No | Pure functions, no DB | — |
| `page-dto.ts:getPageNavByPath` | No | Internal pure helper | — |
| `page-dto.ts:getVisiblePagesForUser` | No | Internal; called by admin layout only | — |
| `page-dto.ts:getPageRbacCapabilities` | No | Yes (admin RBAC tab) | `rbac.*` |
| `page-dto.ts:requirePageAccess` | Yes (gate itself) | — | (already the gate) |

### Out of scope (mutations)

| DTO function | Why out of scope |
|---|---|
| `booking-dto.ts:createBooking` | Mutation — already gated at action layer |
| `availability-dto.ts:createBlockedSlotDTO` | Mutation |
| `availability-dto.ts:deleteBlockedSlotDTO` | Mutation |

### Behavior change to flag

`availability-dto.ts:33-43` has a local `requireAdmin()` that **only checks session, not permission** (broken check). Replacing it with the real `requireDtoPermission(availabilityKey)` is a **behavior change**: previously any logged-in user could call `getCourtsDTO` / `getBlockedSlotsDTO`; after this plan, only users with `availability.*` can. This is the correct behavior — the existing check is a no-op. Flag in Risks.

## Approach

### 1. Add `requireDtoPermission` to `data/permissions-dto.ts`

```ts
import { getSessionUserDTO } from '@/data/auth';

/**
 * Throws if the current session user lacks the given permission key.
 * Reuses the existing `getUserPermissions` + `hasPermission` (which already
 * supports wildcards: `bookings.*` covers `bookings.view`, etc.).
 *
 * Call this as the first line of any DTO that should be gated.
 */
export async function requireDtoPermission(key: PermissionString): Promise<void> {
  const user = await getSessionUserDTO();
  if (!user) {
    throw new Error('Unauthorized');
  }
  const perms = await getUserPermissions(user.id);
  if (!hasPermission(perms, key)) {
    throw new Error(`Forbidden: missing permission "${key}"`);
  }
}
```

Wildcard handling: `hasPermission` already does prefix.* matching. So a DTO requiring `bookings.view` is auto-allowed if the user has `bookings.*`. No special-casing needed.

### 2. Per-file key constants

Each DTO file declares its keys at the top. Type-safe via `PermissionString`.

```ts
// data/booking-dto.ts
const BOOKING_KEYS = {
  view:   'bookings.view'   as PermissionString,
  admin:  'bookings.*'      as PermissionString,
} as const;
```

### 3. Each protected DTO calls the helper as the first line

```ts
export async function getBookingDTO(ref: string): Promise<BookingConfirmationDTO | null> {
  await requireDtoPermission(BOOKING_KEYS.view);
  // ... existing body
}
```

### 4. Replace the broken inline `requireAdmin` in `availability-dto.ts`

Currently:

```ts
async function requireAdmin(): Promise<void> {
  const user = await getSessionUserDTO();
  if (!user) throw new Error('Unauthorized');
  // ← no permission check! any logged-in user passes
}
```

After:

```ts
// File-level constant
const AVAILABILITY_KEYS = {
  admin: 'availability.*' as PermissionString,
};

// Inline at call site
async function requireAvailabilityAdmin(): Promise<void> {
  await requireDtoPermission(AVAILABILITY_KEYS.admin);
}
```

## Affected Files

| File | Change |
|---|---|
| `data/permissions-dto.ts` | Add `requireDtoPermission(key)` helper |
| `data/booking-dto.ts` | Add `BOOKING_KEYS` constant; call helper in `getBookingDTO`, `getAdminDashboardData`, `getAdminBookingsDTO` |
| `data/availability-dto.ts` | Add `AVAILABILITY_KEYS` constant; replace broken inline `requireAdmin` with real permission check; call in `getCourtsDTO`, `getBlockedSlotsDTO` |
| `data/page-dto.ts` | Add `PAGE_KEYS` constant; call helper in `getAllPages`, `getPageRbacCapabilities` |

## Steps

- [ ] 1. Add `requireDtoPermission(key)` to `data/permissions-dto.ts`.
- [ ] 2. Add `BOOKING_KEYS` to `data/booking-dto.ts`. Call helper in `getBookingDTO`, `getAdminDashboardData`, `getAdminBookingsDTO`.
- [ ] 3. Add `AVAILABILITY_KEYS` to `data/availability-dto.ts`. Replace broken inline `requireAdmin` with helper-based version. Call in `getCourtsDTO`, `getBlockedSlotsDTO`.
- [ ] 4. Add `PAGE_KEYS` to `data/page-dto.ts`. Call helper in `getAllPages`, `getPageRbacCapabilities`.
- [ ] 5. Verify with `npx tsc --noEmit` and `npm run lint` (filtered for refactored files).
- [ ] 6. Run MCP error gate (`get_errors` + `test_connection` + `SELECT 1`).
- [ ] 7. Live smoke: log in as a regular customer, hit a booking DTO that requires `bookings.*` — should throw / 500.
- [ ] 8. Live smoke: log in as admin, hit the same DTO — should succeed.

## Risks

- **Behavior change in `availability-dto.ts`**: the existing inline `requireAdmin` only checks session, not permission. After this plan, only users with `availability.*` can call `getCourtsDTO` and `getBlockedSlotsDTO`. This is the correct behavior (the old check was a no-op), but if any caller is currently a logged-in non-admin user, they'll get a 500. Mitigation: check existing callers (`app/(protected)/admin/availability/page.tsx` likely is admin-only; no regression expected).

- **Page DTO internal helpers** (`getPageByPath`, `getPageById`, `getPageNavByPath`) are not gated individually. They are called only from `matchPage` and `requirePageAccess`, which are upstream-gated. Skipping them is correct. If a future caller bypasses the gate, they'd be unprotected. Mitigation: leave a comment in the file noting the implicit gate.

- **Out of scope: row-level filter for per-user DTOs**. `getBookingDTO` checks the user has `bookings.view` but does not check that the booking belongs to the current user. A user with `bookings.view` (e.g., a staff member) could see any user's booking. The row filter is a separate task (would use a Prisma Client Extension). Flag in Deviations.

- **`requirePageAccess` in `data/page-dto.ts` is the route gate itself**. It is already correctly using `hasPermission(perms, page.requiredPermissionKey)`. No change needed.

- **`getAllActivePages` in `data/page-dto.ts` is used by the public navbar**. Adding a perm check would break the public site. Keep ungated — it returns public metadata for sidebar rendering.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 errors in refactored files.
2. **Lint** — `npm run lint` returns 0 new warnings.
3. **Strict grep** — `grep -L "requireDtoPermission\|requirePageAccess" data/booking-dto.ts data/availability-dto.ts` should be empty (all protected DTOs are gated). Note: `data/page-dto.ts` and `data/court-dto.ts` are partial — only some functions are protected.
4. **MCP error gate** — `get_errors` empty, `test_connection` healthy, `SELECT 1` returns 1.
5. **Manual smoke (with seeded admin user)**:
   - Logged in as admin → `/admin/bookings` → renders (admin has `bookings.*`).
   - Logged in as customer → directly call a DTO that needs `bookings.*` → throws Forbidden.
   - Logged in as customer → `/customer/profile` → renders their own profile (uses `profile.view` on action layer, not DTO layer).
6. **Grep that no DTO is accidentally double-gated** — `grep "requireDtoPermission" data/` should show exactly the planned call sites.

## Deviations

(empty until implementation begins)
