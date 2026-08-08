# Phase 2 Implementation - Task #4 Venue CRUD page

Date: 2026-08-08
Dev server: http://localhost:3004

---

## Files Created

### New files
- `lib/schemas/venue-schema.ts` — Zod schema for venue forms (name, address, location, coordinates JSON string). Mirrors `court-schema.ts`.
- `lib/queries/venue.ts` — Extended with `getVenuesPaginated({page, pageSize, search})` using `OR` on name/address/location. Returns `Venue` objects with `courtCount` from `_count.courts`.
- `data/venue-dto.ts` — `getVenueDTO(uuid)` for server-only venue data access.
- `data/dto-types.ts` — Added `VenueDTO` interface (added `VenueDTO` type only, existing types untouched).
- `actions/venue-actions.ts` — `addVenue`, `updateVenue`, `deleteVenue` server actions. Delete pre-checks bookings via `prisma.booking.findFirst({where:{court:{venueId}}})` and returns error if found.
- `lib/utils/toast-utils.ts` — Added `showVenueDeleteSuccess(venueName)` and `showVenueEditSuccess(venueName)`.
- `lib/icons/page-icons.ts` — Added `map-pin: MapPin` entry.
- `app/(protected)/admin/venues/page.tsx` — Async server component. `Promise.all` with `getVenuesPaginated` only (no extra lookups unlike courts). Table columns: Name / Address / Location / Courts / Actions.
- `app/(protected)/admin/venues/loading.tsx` — Loading skeleton.
- `app/(protected)/admin/venues/_components/venues-search.tsx` — Debounced search, deps `[debouncedSearch]` only (not searchParams — mirrors the courts/rbac pattern, not the buggy bookings-search).
- `app/(protected)/admin/venues/_components/venues-pagination-client.tsx` — URL state client wrapper.
- `app/(protected)/admin/venues/_components/venues-pagination.tsx` — `PAGE_SIZE_OPTIONS = [10, 25, 50]`, resets page on pageSize change.
- `app/(protected)/admin/venues/_components/add-venue-dialog.tsx` — `useState(false)` driven Dialog with `AddVenueForm`.
- `app/(protected)/admin/venues/_components/add-venue-form.tsx` — RHF + zodResolver, `useTransition`, name/address/location/coordinates fields.
- `app/(protected)/admin/venues/_components/edit-venue-dialog.tsx` — Controlled dialog, parent passes `open`/`onOpenChange`.
- `app/(protected)/admin/venues/_components/venue-actions-cell.tsx` — Edit pencil + delete trash buttons, `useTransition` for delete, `showVenueDeleteSuccess` + `showErrorToast` on result.
- `app/(protected)/admin/venues/_components/venues-table-skeleton.tsx` — 5-row skeleton matching table columns.
- `tests/admin-venues-crud.spec.ts` — CREATE (add venue), READ (verify in table), UPDATE (edit name), DELETE (remove row), full CRUD cycle. Port 3004.
- `tests/admin-venues-pagination-search.spec.ts` — Search by name, next page, rows per page, reset page on search, total count, last page, debounce verification. Port 3004.

### Modified files
- `lib/auth/permissions-seed.ts` — Added `{ resource: 'pages', action: 'venues', key: 'pages.venues' }` to `PERMISSION_DEFINITIONS`. Added `PAGES_VENUES: 'pages.venues'` to `PERMISSIONS`. Added `'pages.venues'` to `ROLE_PERMISSION_KEYS.admin` and `'super-admin'`.
- `prisma/seed.ts` — Added `{ pathPattern: '/admin/venues', displayName: 'Manage Venues', sortOrder: 22, icon: 'map-pin', requiredPermissionId: permissionIdByKey.get('pages.venues') }` to page seeds.

### Seed applied
- `npx prisma db seed` ran successfully — `pages.venues` permission exists and `/admin/venues` page row exists in DB.

---

## Key design decisions

1. **Search matches name, address, location** (OR condition) — courts only matches `name`, venues are more discoverable with multi-field search.
2. **Delete pre-checks bookings** — `deleteVenue` does `prisma.booking.findFirst({where:{court:{venueId}}})` before delete. If found, returns `{success: false, error: string}` and surfaces via `showErrorToast`. This avoids the FK RESTRICT error bubbling up as a generic 500.
3. **Coordinates stored as JSON string in DB** — form accepts an optional `coordinates` field as a JSON string `{"lat":14.5,"lng":121.0}` and parses it server-side before writing to the `Json?` column. Edit form reads `JSON.stringify(venue.coordinates)` for the input default value.
4. **Courts count is `_count.courts`** — no N+1; done in the same query via Prisma's `_count` select.
5. **No `sportTypeId` or `operatingHours`** — unlike courts, venues have no sport type binding and no operating hours (those live on courts).
6. **URL-only state for pagination** — no React state; `VenuesPaginationClient` reads/writes URL params directly.

---

## Verified
- All TypeScript files pass `post-tool-typecheck` hook (no type errors).
- `npx prisma db seed` ran without errors.
- File structure mirrors `app/(protected)/admin/courts/` exactly.
