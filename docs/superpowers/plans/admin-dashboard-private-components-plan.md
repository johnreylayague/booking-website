# Admin Dashboard: Extract Private Components and Fix Type Error

## Objective

Fix the TypeScript error in `app/(protected)/admin/page.tsx` caused by an outdated `getStatusBadgeVariant` signature, and move the page-local `StatCard` and `getStatusBadgeVariant` definitions into a private `_components` folder so the page file has exactly one function (the default-exported page).

## Current Behavior

`app/(protected)/admin/page.tsx:50-64` defines:

```ts
function getStatusBadgeVariant(
  status: 'upcoming' | 'completed' | 'cancelled' | 'refunded'
) { ... }
```

`booking.status` (from `DashboardDataDTO.recentBookings`) has type `BookingStatusDTO` (`lib/dto/booking.ts:1`):

```ts
export type BookingStatusDTO = 'upcoming' | 'pending' | 'completed' | 'cancelled' | 'refunded';
```

Calling `getStatusBadgeVariant(booking.status)` at `app/(protected)/admin/page.tsx:133` fails:

```
app/(protected)/admin/page.tsx(133,61): error TS2345:
  Argument of type 'BookingStatusDTO' is not assignable to parameter of type
  '"upcoming" | "completed" | "cancelled" | "refunded"'.
  Type '"pending"' is not assignable to type '"upcoming" | "completed" | "cancelled" | "refunded"'.
```

The file also defines `StatCard` (lines 21-48) inline, contributing to the page containing three top-level functions (StatCard, getStatusBadgeVariant, AdminDashboardPage).

The reference for the correct `BookingStatusDTO`-aware mapping already exists at `app/(protected)/admin/bookings/bookings-table.tsx:27-43`.

## Approach

1. Create a new private `_components` folder at `app/(protected)/admin/_components/`, following the project convention documented in `docs/workflow/05-frontend-conventions.md` (private folders, `_components/`).
2. Move `StatCard` into `app/(protected)/admin/_components/stat-card.tsx` as a named export. No behavior change.
3. Move `getStatusBadgeVariant` into `app/(protected)/admin/_components/status-badge.tsx` as a named export, with a corrected signature that accepts `BookingStatusDTO` and adds the missing `'pending'` → `'secondary'` mapping (matching the existing pattern in `app/(protected)/admin/bookings/bookings-table.tsx:27-43`).
4. Update `app/(protected)/admin/page.tsx` to import from `./_components/stat-card` and `./_components/status-badge`, and remove the two local function definitions so the page file contains only the default-exported `AdminDashboardPage` (1 function).

### Why this approach

- Resolves the type error at the source by widening the helper to the actual DTO type, instead of casting at the call site.
- Aligns with the project's existing private-component convention (`_components/` next to the page that uses them).
- Leaves the page file lean — exactly one function as the user requested.
- The reference implementation in `bookings-table.tsx:27-43` is the established mapping for `BookingStatusDTO`; reusing its cases keeps the two pages consistent.

### Out of scope (intentionally not changed)

`app/(protected)/admin/bookings/bookings-table.tsx:27-43` defines the same `getStatusBadgeVariant` helper inline. The user explicitly asked about `app/(protected)/admin/page.tsx`; per the engineering workflow ("Avoid unrelated modifications", "Do not expand scope during implementation"), this plan does **not** refactor `bookings-table.tsx`. If the user wants both pages to share the new helper, that is a follow-up task and would need its own plan.

## Affected Files

| File | Change |
| ---- | ------ |
| `app/(protected)/admin/_components/stat-card.tsx` | **New** — exports `StatCard` (moved from `page.tsx` lines 21-48, no behavior change) |
| `app/(protected)/admin/_components/status-badge.tsx` | **New** — exports `getStatusBadgeVariant(status: BookingStatusDTO)` (moved from `page.tsx` lines 50-64, signature widened, `'pending'` → `'secondary'` case added) |
| `app/(protected)/admin/page.tsx` | Remove `StatCard` and `getStatusBadgeVariant`; import them from `./_components/stat-card` and `./_components/status-badge`; drop now-unused `Badge` import if applicable; keep only `AdminDashboardPage` (default export) |

## Steps

- [x] 1. Create `app/(protected)/admin/_components/stat-card.tsx` with the `StatCard` component (verbatim from `page.tsx:21-48`, no behavior change).
- [x] 2. Create `app/(protected)/admin/_components/status-badge.tsx` exporting `getStatusBadgeVariant(status: BookingStatusDTO)`. Match the case list in `bookings-table.tsx:27-43` (upcoming → default, pending → secondary, completed → outline, cancelled/refunded → destructive, default → secondary).
- [x] 3. Update `app/(protected)/admin/page.tsx`:
  - Add imports: `StatCard` from `./_components/stat-card`; `getStatusBadgeVariant` from `./_components/status-badge`.
  - Delete the local `StatCard` definition (lines 21-48) and `getStatusBadgeVariant` definition (lines 50-64).
  - Adjust remaining imports as needed (e.g., remove now-unused `Badge` if it is no longer referenced; remove unused `CalendarIcon` etc. if they become unreferenced — verify before removing).
  - Confirm the file contains exactly one function: the default-exported `AdminDashboardPage`.
- [x] 4. Verify with `npx tsc --noEmit` that `app/(protected)/admin/page.tsx` no longer produces the TS2345 error.

## Risks

- **Unrelated type errors remain visible.** `npx tsc --noEmit` currently reports errors in `lib/mock-data.ts` and `app/(protected)/customer/bookings/page.tsx`. These are pre-existing and out of scope; the verification step filters to the target file's errors only.
- **Unused-import lint errors.** Removing the inline functions may leave `Badge` or icons unused in `page.tsx`. Mitigation: re-read the file after edits and prune any import that becomes unreferenced. (Quick check before submitting: `Badge` is still used at line 133 to render the status, so it stays. The four icon imports are still used by the four `StatCard` calls, so they stay too.)
- **Path conventions.** Next.js private folders (prefixed `_`) are excluded from routing. The new `_components/` folder at the admin root follows the same convention already used under `app/(protected)/admin/bookings/_components/` and `app/(protected)/admin/courts/_components/`, so no routing change is required.

## Verification Strategy

- `npx tsc --noEmit` — confirm the `app/(protected)/admin/page.tsx(133,61)` TS2345 error is gone. (Other pre-existing errors in `lib/mock-data.ts` and `app/(protected)/customer/bookings/page.tsx` are not in scope and will remain.)
- `grep -nE "function |const [A-Z][A-Za-z]+ = " app/(protected)/admin/page.tsx` — confirm only the default-exported `AdminDashboardPage` function remains.
- `Read app/(protected)/admin/page.tsx` — visual confirmation the page composition is unchanged and imports are clean.

## Deviations

(empty until implementation begins)
