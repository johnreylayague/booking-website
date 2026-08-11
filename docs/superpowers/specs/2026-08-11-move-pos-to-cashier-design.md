# Move Public Terminal POS into Cashier + Add Sidebar Page — Design

**Date:** 2026-08-11
**Status:** Draft
**Branch:** `20-auth-add-user-type-admincustomer-role`

---

## Overview

Two parallel booking surfaces exist today:

1. **Public POS at `/booking`** — 11 client components under `app/(public-terminal)/booking/`. No auth required. The cashier uses it to take new bookings.
2. **Cashier list view at `/cashier/booking`** — paginated table of today's bookings, with check-in and no-show. Requires cashier login.

We are moving the POS into the cashier section (gated by login) and relocating the list view to a new sub-route so the cashier URL can host the POS. We are also adding a new sidebar entry — registered through the existing `Page` Prisma model and `cashier.access` RBAC — so the cashier sees the POS in the sidebar.

Intended outcome: a single, auth-gated cashier surface. The cashier signs in once, sees the POS in the sidebar alongside the existing list / today / history pages, and uses the in-app POS to take new bookings. The unauthenticated `/booking` route is retired.

## Source-of-truth decisions

1. **POS moves to `/cashier/booking`.** The existing list view at this URL is moved to `/cashier/booking-list` so the URL slot is free for the POS.
2. **`/booking` (the public POS) is deleted.** No redirect — the route simply stops existing. The proxy does not match `/booking` after the deletion; unrequested legacy users will see a 404.
3. **Sidebar entry for the moved POS is a `Page` model row.** Reuses the existing `Page` infrastructure (no new Prisma model, no new permission key). The cashier `Role` already has `cashier.access`; the new page row reuses that permission.
4. **List view stays in `(protected)`, just at a new URL.** All four cashier list pages — `booking-list`, `today`, `history` — share the same `_components/`. Today + History import from the new location.

## 1. File moves

All moves use `git mv` to preserve history. No rewrites.

### 1.1 Move the public POS into `(protected)/cashier/booking/`

| Source | Destination |
|---|---|
| `app/(public-terminal)/booking/layout.tsx` | `app/(protected)/cashier/booking/layout.tsx` |
| `app/(public-terminal)/booking/page.tsx` | `app/(protected)/cashier/booking/page.tsx` |
| `app/(public-terminal)/booking/_components/cashier-dashboard-client.tsx` | `app/(protected)/cashier/booking/_components/cashier-dashboard-client.tsx` |
| `app/(public-terminal)/booking/_components/cashier-header.tsx` | `app/(protected)/cashier/booking/_components/cashier-header.tsx` |
| `app/(public-terminal)/booking/_components/checkout-card.tsx` | `app/(protected)/cashier/booking/_components/checkout-card.tsx` |
| `app/(public-terminal)/booking/_components/court-grid.tsx` | `app/(protected)/cashier/booking/_components/court-grid.tsx` |
| `app/(public-terminal)/booking/_components/customer-filled-state.tsx` | `app/(protected)/cashier/booking/_components/customer-filled-state.tsx` |
| `app/(public-terminal)/booking/_components/customer-search-panel.tsx` | `app/(protected)/cashier/booking/_components/customer-search-panel.tsx` |
| `app/(public-terminal)/booking/_components/inline-selection-summary.tsx` | `app/(protected)/cashier/booking/_components/inline-selection-summary.tsx` |
| `app/(public-terminal)/booking/_components/payment-empty-state.tsx` | `app/(protected)/cashier/booking/_components/payment-empty-state.tsx` |
| `app/(public-terminal)/booking/_components/payment-filled-state.tsx` | `app/(protected)/cashier/booking/_components/payment-filled-state.tsx` |
| `app/(public-terminal)/booking/_components/time-slot-picker.tsx` | `app/(protected)/cashier/booking/_components/time-slot-picker.tsx` |
| `app/(public-terminal)/booking/_components/modals/walk-in-dialog.tsx` | `app/(protected)/cashier/booking/_components/modals/walk-in-dialog.tsx` |
| `app/(public-terminal)/booking/_components/modals/payment-dialog.tsx` | `app/(protected)/cashier/booking/_components/modals/payment-dialog.tsx` |

After the move, delete `app/(public-terminal)/` entirely.

The new layout sits inside `(protected)`, so the parent `(protected)/layout.tsx` (with `requirePageAccess`) and the parent `(protected)/cashier/layout.tsx` (with the sidebar) automatically wrap it. The slim `CashierHeader` (today's date + live clock) is kept as a secondary header so the cashier can see the current day at a glance.

### 1.2 Relocate the list view to `(protected)/cashier/booking-list/`

| Source | Destination |
|---|---|
| `app/(protected)/cashier/booking/page.tsx` | `app/(protected)/cashier/booking-list/page.tsx` |
| `app/(protected)/cashier/booking/loading.tsx` | `app/(protected)/cashier/booking-list/loading.tsx` |
| `app/(protected)/cashier/booking/_components/cashier-bookings-filters.tsx` | `app/(protected)/cashier/booking-list/_components/cashier-bookings-filters.tsx` |
| `app/(protected)/cashier/booking/_components/cashier-bookings-table.tsx` | `app/(protected)/cashier/booking-list/_components/cashier-bookings-table.tsx` |
| `app/(protected)/cashier/booking/_components/cashier-bookings-table-skeleton.tsx` | `app/(protected)/cashier/booking-list/_components/cashier-bookings-table-skeleton.tsx` |
| `app/(protected)/cashier/booking/_components/cashier-bookings-pagination.tsx` | `app/(protected)/cashier/booking-list/_components/cashier-bookings-pagination.tsx` |
| `app/(protected)/cashier/booking/_components/check-in-button.tsx` | `app/(protected)/cashier/booking-list/_components/check-in-button.tsx` |
| `app/(protected)/cashier/booking/_components/no-show-button.tsx` | `app/(protected)/cashier/booking-list/_components/no-show-button.tsx` |
| `app/(protected)/cashier/booking/_components/time-left-cell.tsx` | `app/(protected)/cashier/booking-list/_components/time-left-cell.tsx` |

After the move, also update the cross-imports inside `app/(protected)/cashier/today/page.tsx` and `app/(protected)/cashier/history/page.tsx` — they currently import from `../booking/_components/...`; change those paths to `../booking-list/_components/...`. No other files import the moved list components.

## 2. Sidebar entry — new `Page` row

The cashier sidebar is **dynamically** built from the `Page` Prisma model — it is not hand-written. The flow is:

```
prisma/seed.ts (pageSeeds)
  → Page table rows
  → services/page-service.ts (getVisiblePagesForUser)
  → app/(protected)/cashier/layout.tsx (filters pathPattern.startsWith('/cashier'))
  → <CashierSidebar visibleHrefs pages />
```

So adding a sidebar entry = adding a `Page` row in the seed, then re-running `npx prisma db seed`.

### 2.1 Changes to `prisma/seed.ts`

In the `pageSeeds` array (lines 166-193), update the four cashier entries to reflect the new layout. Concretely:

```ts
// 1. KEEP /cashier/booking row, but rename — it's now the POS
{ pathPattern: '/cashier/booking',     displayName: 'New Booking',     requiredPermissionId: permissionIdByKey.get('cashier.access') ?? null,  routeType: 'UI', sortOrder: 72,  icon: 'plus-circle' },

// 2. ADD a NEW /cashier/booking-list row — the list view
{ pathPattern: '/cashier/booking-list', displayName: 'Bookings',        requiredPermissionId: permissionIdByKey.get('cashier.access') ?? null,  routeType: 'UI', sortOrder: 73,  icon: 'list-ordered' },

// (The /cashier/today and /cashier/history rows stay at sortOrder 74/75, just shifted up by 1 if we want to keep order. No strict requirement.)
```

### 2.2 Icon key

`icon: 'plus-circle'` is the proposed new key for the POS sidebar item. It must be registered in `lib/icons/page-icons.ts` before the seed runs. If the key is not present, the sidebar will fall back to the default icon (the layout already handles this gracefully), but we should add it explicitly.

Add to `lib/icons/page-icons.ts`:

```ts
import { PlusCircle } from 'lucide-react';
// inside the ICON_MAP object:
'plus-circle': PlusCircle,
```

### 2.3 No new permission key

`cashier.access` is the only permission key on the cashier section today. The new `Page` rows reuse it. `ROLE_PERMISSION_KEYS.cashier` (`lib/auth/permissions-seed.ts:195-199`) already grants `cashier.access` to the cashier role, so the new rows are visible automatically after the seed.

## 3. Proxy / auth

No changes to `proxy.ts`. The matcher already covers `/cashier/:path*` and bare `/cashier`, so both `/cashier/booking` (POS) and `/cashier/booking-list` (list) are gated. The retired `/booking` route is no longer in the matcher (it never was), so unrequested users get a 404.

## 4. Reused functions / utilities

| Concern | Path |
|---|---|
| Server data fetcher for the POS | `data/cashier-booking-dto.ts:53-99` (`getCashierTodaySnapshot`) — no change |
| Server actions for the POS | `actions/cashier-booking-actions.ts` (`createCashierBooking`, `searchCustomersForCashier`, `createWalkInProfile`) — no change |
| Server action for the list view | `actions/cashier-booking-actions.ts` (`getCashierBookingsAction`) — no change |
| Sidebar page resolver | `services/page-service.ts` (`getVisiblePagesForUser`) — no change |
| Page-permission gate | `app/(protected)/layout.tsx` (`requirePageAccess`) — no change |
| Icon resolver | `lib/icons/page-icons.ts` (`getPageIcon`) — add `'plus-circle'` key |

## 5. What we are NOT doing

- Not adding a new `Table` Prisma model. The user explicitly said the new sidebar entry should reuse the existing `Page` table + RBAC.
- Not adding a new permission key. `cashier.access` is reused, matching the other cashier pages.
- Not modifying `proxy.ts`.
- Not removing `CashierHeader` from the moved layout. It stays as a secondary date/clock strip.
- Not rewriting any of the moved components. They are file-relocated only.

## 6. Verification

1. **Build / typecheck**
   - `npx tsc --noEmit` — confirm zero new type errors after the moves. The cross-imports in `today/page.tsx` and `history/page.tsx` are the most likely place for a stale import to surface.
   - `npx prisma generate` — refresh client (no schema change, but the dev server uses the generated types).

2. **Seed**
   - `npx prisma db seed` — the seed should upsert (not insert) the cashier `Page` rows, since the path strings are already unique.

3. **Route probes** (server already running on port 3000)
   - `curl -sI http://localhost:3000/cashier/booking` → `307` (auth redirect; expected when unauthenticated).
   - `curl -sI http://localhost:3000/cashier/booking-list` → `307` (auth redirect).
   - `curl -sI http://localhost:3000/booking` → `404` (route deleted).

4. **Browser smoke test** — sign in at `http://localhost:3000/auth/cashier/login` with `cashier@example.com` / `Cashier123!` and confirm:
   - Sidebar shows the "New Booking" item pointing at `/cashier/booking`.
   - Clicking it renders the POS UI (court grid + time-slot picker + customer search + checkout card).
   - The "Bookings" list is reachable at `/cashier/booking-list` and still shows the existing table with check-in / no-show.
   - Today + History still work (they import the moved components from the new path).
   - Creating a booking from the new POS path succeeds end-to-end (writes to `booking` via `createCashierBooking`).
