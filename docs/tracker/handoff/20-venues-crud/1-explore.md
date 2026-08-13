# Phase 1 Findings - Task #4 Venue CRUD page (reference: /admin/courts)

Working tree: D:/Github/booking-website/.claude/worktrees/20-auth-add-user-type-admincustomer-role/.claude/worktrees/20-venues-crud
Date: 2026-08-08
Next.js: 16.2.10 (App Router, RSC, server actions). Prisma 7.8.0 / MariaDB 10.x.
Read-only analysis; no source files were modified.

---

## 1. Venue schema (Prisma + live DB)

Source: `prisma/schema.prisma:30-44` and the `20260804102107_init` migration (`prisma/migrations/20260804102107_init/migration.sql:15-28`).

Fields (all required unless noted):

| Field         | Type           | Notes                                                                  |
|---------------|----------------|------------------------------------------------------------------------|
| `id`          | `Int` PK       | `@id @default(autoincrement())`                                        |
| `uuid`        | `String(191)`  | `@unique @default(uuid())` (`venue_uuid_key`)                          |
| `name`        | `String(191)`  | Required (no DB-level unique constraint)                               |
| `address`     | `String(191)`  | Required                                                               |
| `location`    | `String(191)`  | Required, indexed (`venue_location_idx` BTREE)                         |
| `coordinates` | `Json?`        | Nullable; live rows hold `{"lat":<num>,"lng":<num>}` (string in MySQL) |
| `createdAt`   | `DateTime`     | `@default(now())` `current_timestamp(3)`                               |
| `updatedAt`   | `DateTime`     | `@updatedAt`                                                           |

Relations:
- `Venue.courts` -> `Court[]` (`schema.prisma:40`, `migration.sql:352`). `Court.venueId` is `ON DELETE CASCADE ON UPDATE CASCADE`, so deleting a venue cascades to its courts.
- No `Page` / RBAC / `SportType` join (venues are independent of sport type and page access).

Constraints (live DB, `mcp__mysql__list_constraints`):
- `PRIMARY KEY (id)`
- `UNIQUE (uuid)` (`venue_uuid_key`)
- A `CHECK` named `coordinates` exists on the venue table (Prisma-generated JSON-validity check).

Live data (2 rows):
- `7c145954-3615-4ba4-8cde-86379b8cfdc7` Downtown Sports Complex, 4 courts.
- `d951cd7a-4efa-454d-ae11-4c1bcd379d93` Community Sports Center, 72 courts (the seed merges by name+address — see "Seed gotcha" below).

Seed gotcha: `prisma/court-seed.ts:87-103` looks up venues by `name`+`address`, not by `key`, so re-running the seed overwrites the same row. New venues will be created only if a unique `name`/`address` pair is added.

## 2. Reference page: `app/(protected)/admin/courts/page.tsx`

`app/(protected)/admin/courts/page.tsx:1-119`

1. **Server Component** `AdminCourtsPage` (`:29-118`), `async`.
2. **Page-level access gate** lives in the parent layout (`app/(protected)/layout.tsx:33-66`) which calls `requirePageAccess('/admin/courts')`. The page itself does not duplicate a check. Comment at `page.tsx:30-31` confirms.
3. **searchParams typed as Promise** — `{ page?, pageSize?, search? }` (`:20-25`).
4. **Page parsing + clamping** (`:33-40`):
   - `page = max(1, parseInt(...))`
   - `pageSize = clamp(parseInt(...), 10, 100)`; `DEFAULT_PAGE_SIZE = 10` (`:27`).
   - `search = params.search ?? ''`.
5. **Promise.all of three lookups** (`:42-46`): `getCourts({page,pageSize,search})` + `getVenues()` + `getSportTypes()`, each wrapped in `withErrorHandling` (`lib/queries/errors.ts:4-14`).
6. **Render tree** (`:50-117`): header + `<AddCourtDialog venues={venues} sportTypes={sportTypes} />`; `<CourtsSearch />` (client, debounced); `<Table>` with columns Name / Sport (Badge) / Venue / Price / Actions; empty-state row; `<CourtsPaginationClient page pageSize totalPages total />`.

Server actions called by the courts feature live in `actions/court-actions.ts:43-203`:

- `addCourt(formData)` (`:43-126`) — validate with `courtFormSchema`, resolve sportType+venue UUIDs to DB ids (`getSportTypeByUuid`, `getVenueByUuid`), seed default `OperatingHours` for the new court, `prisma.court.create`, then `revalidatePath('/admin/courts')`.
- `updateCourt(courtUuid, formData)` (`:128-190`) — same parse/resolve flow, then `prisma.court.update({where:{uuid:courtUuid}})`, `revalidatePath('/admin/courts')`.
- `deleteCourt(courtUuid)` (`:192-203`) — `prisma.court.delete({where:{uuid:courtUuid}})`, `revalidatePath('/admin/courts')`. Each action starts with `await requireAuth()`.

The page renders, and the dialog/form subcomponents invoke the actions — the page itself does not call actions.

## 3. Existing venue artifacts

Routes / components (`app/**/`):
- `app/(protected)/admin/courts/_components/*` (AddCourtDialog, AddCourtForm, EditCourtDialog, CourtActionsCell) all consume `venues: VenueOption[]` to populate the venue `<Select>` (e.g. `add-court-form.tsx:18,28`). They are *consumers*, not admin surfaces.
- `app/(public)/page.tsx:14-18` reads `venueCount` from `getStats` for a public stat tile.
- `app/(public)/courts/[id]/page.tsx:66` and `app/(protected)/customer/bookings/_components/booking-card.tsx:25` display a court's venue name only.

There is **no `app/(protected)/admin/venues/` folder, no `actions/venue-actions.ts`, no `lib/queries/venue*` paginated reader, and no `lib/schemas/venue-schema.ts`.** Task #4 is greenfield except for the existing `getVenues()` helper.

Server actions referencing venues: only `actions/court-actions.ts:3,16,34,48,72-76,101,136,159-163,177` (resolve venue UUID -> id, store on Court rows). No add/update/delete for the venue entity.

The one venue query that exists: `lib/queries/venue.ts:1-23`
```ts
export interface VenueOption { uuid; dbId; name; address; location; }
export async function getVenues(): Promise<VenueOption[]> { ... prisma.venue.findMany({orderBy:{name:'asc'}}) ... }
```
A single `getVenueByUuid(uuid)` is colocated in `lib/queries/court.ts:8-10`.

The shared type `lib/types.ts:31-36` declares a thin `Venue { id, name, address, courts[] }` but it is not used by any admin code — admin courts builds its own `Court` DTO (`data/court-dto.ts:1-56`).

## 4. Admin chrome and how tabs are defined

- Layout: `app/(protected)/admin/layout.tsx:1-31`. Server component, fetches the session user and calls `getVisiblePagesForUser(user.id)`. Wraps with `<AdminSidebar visibleHrefs={...} pages={...} userName={...} userEmail={...} />` + `<div className="flex-1 p-8 overflow-auto">{children}</div>`. No internal tabs.
- Sidebar: `components/admin/admin-sidebar.tsx:39-115`. Renders one `<Link>` per `pathPattern` it receives; no internal tab state. The list comes from the DB `page` table (`services/page-service.ts:117-132` `getVisiblePagesForUser`), filtered by permission keys. The "tabs" the user perceives are independent admin URLs.
- The `Page` model is the source of truth for both route registration and permission gating (`prisma/schema.prisma:378-413`).
- Each admin page is gated by `app/(protected)/layout.tsx:33-66` (`requirePageAccess`) which uses `findActivePageByPath(pathname)` (`data/page-dto.ts:160-202`).

Current `page` rows (live DB query):
```
pathPattern            displayName           sortOrder  requiredPermissionId
/                       Home                 0          null
/auth/customer          Customer Login       1          39
/admin                  Dashboard            10         18 (admin.access)
/admin/courts           Manage Courts        20         26 (pages.courts)
/admin/courts/*         Court Detail         21         26 (pages.courts)
/admin/operating-hours  Operating Hours      25         33 (pages.admin.availability)
/admin/availability     Availability         30         28 (pages.availability)
/admin/bookings         Bookings             40         27 (pages.bookings)
/admin/rbac             Roles & Permissions  50         29 (pages.rbac)
/admin/pages            Pages                60         29 (pages.rbac)
/staff                  Staff Home           70         19
/customer               Account              80         20
/customer/bookings      My Bookings          81         20
/customer/profile       Profile              82         17
/api/auth/**            Better Auth Routes   999        null
```

The `page` table **does not have a `/admin/venues` row.** `prisma/seed.ts:140-172` registers only those 14 rows. Database query for permissions with `venue` in any column returned `[]` — no `pages.venues` permission exists yet.

Catch-all: `app/(protected)/admin/[...slug]/page.tsx:1-16` calls `notFound()`, so even a hard-coded URL would hit the not-found boundary if `/admin/venues` were routed before the page row exists.

Implication for Task #4: a working `/admin/venues` URL needs (a) a new `page` row (`pathPattern='/admin/venues'`, `displayName='Manage Venues'`, `icon`, `requiredPermissionId` -> new `pages.venues` permission, `sortOrder` between 21 and 25, e.g. 22), (b) a matching permission row seeded via `lib/auth/permissions-seed.ts:5-65`, and (c) `ROLE_PERMISSION_KEYS.admin`/etc. updated so admin still passes the gate. Without these the page is unreachable.

## 5. CRUD pattern on the courts page (to mirror)

### shadcn components used
- `Button`, `Input`, `Textarea`, `Select` (Radix-based), `Dialog`, `Badge`, `Table` (`add-court-form.tsx:12-23`, `edit-court-dialog.tsx:7-22`).
- `Field` / `FieldLabel` / `FieldError` from `components/ui/field.tsx` for accessible form layout (RHF + Zod error rendering) (`add-court-form.tsx:22`, `edit-court-dialog.tsx:23`).
- `Loader2` (lucide) on the submit button while `useTransition` pending (`add-court-form.tsx:23,281-285`, `edit-court-dialog.tsx:299-307`, `court-actions-cell.tsx:4,47-51`).
- `useTransition` + `useForm` (RHF) + `zodResolver(courtFormSchema)` — the add dialog uses `useState(false)` to drive `<Dialog open onOpenChange>` (`add-court-dialog.tsx:22-46`); the edit dialog is controlled by the parent row (`edit-court-dialog.tsx:38-40,90`).

### Server action file and call sites
- `actions/court-actions.ts:43` `addCourt(formData)` — called from `add-court-form.tsx:67`.
- `actions/court-actions.ts:128` `updateCourt(courtUuid, formData)` — called from `edit-court-dialog.tsx:76`.
- `actions/court-actions.ts:192` `deleteCourt(courtUuid)` — called from `court-actions-cell.tsx:29`.

Each client component builds a `FormData`, calls the action, then either shows `showFormError(result.errors.form.join(' '))` (add) or `showEditSuccess(name)` + `onOpenChange(false)` (edit). The form-level errors are surfaced via `setError(field, {message, type:'server'})` (`add-court-form.tsx:74-86`).

### Validation
- Zod schema in `lib/schemas/court-schema.ts:3-26` (`courtFormSchema` + `CourtFormState` type). Server uses `result = schema.safeParse(raw); if (!result.success) return { errors: z.flattenError(result.error).fieldErrors };` (`court-actions.ts:57-61, 145-149`).
- Client uses `zodResolver(courtFormSchema)` (`add-court-form.tsx:39`, `edit-court-dialog.tsx:50`).
- Field-level errors render with `<FieldError errors={[fieldState.error]} />`.

### Toasts
- `lib/utils/toast-utils.ts:34-56` provides `showFormError`, `showEditSuccess`, `showDeleteSuccess`. Courts `showDeleteSuccess(court.name)` (`court-actions-cell.tsx:31`) is hardcoded to "Court X deleted" — venues will need a parallel `showVenueDeleteSuccess` or a generic `showDeleteSuccess(message, label)`.

## 6. Pagination pattern

Two layers:
- `app/(protected)/admin/courts/_components/courts-pagination.tsx` (UI, `:1-117`) — `Button` + `Select` with `PAGE_SIZE_OPTIONS = [10, 25, 50]` (`:27`). Total/Showing text on the left, four chevron icon buttons (first/prev/next/last) and "Page N of M" on the right. Pure presentational; receives `onPageChange` / `onPageSizeChange` callbacks.
- `app/(protected)/admin/courts/_components/courts-pagination-client.tsx` (`:1-52`) — `useRouter` + `usePathname`; mutates URL via `updateParams({ page, pageSize })` and `router.push('${pathname}?${params}')` (`:22-40`). **State is the URL only — no React state.** Page size change resets `page: '1'`.

The same split is reused verbatim for `/admin/bookings` (`bookings-pagination.tsx`, `bookings-pagination-client.tsx`) and `/admin/rbac` (`rbac-tab-pagination-client.tsx`).

Note: an unused `components/ui/pagination.tsx` exists (Base-UI styled `Pagination/PaginationContent/...`, `:1-130`) but is **not** what the courts/booking pages currently use. The reference for venues is the courts-style implementation; the new shadcn `<Pagination>` is being migrated to per task #3.

## 7. Search pattern

- `app/(protected)/admin/courts/_components/courts-search.tsx:1-48` is the canonical search.
- Local state: `searchValue` (input text), `debouncedSearch` (500ms `useDebounce` from `lib/hooks.ts:3-12`).
- Two effects:
  - **URL -> input**: `useEffect(() => setSearchValue(searchParams.get('search') ?? ''), [searchParams])` (`:20-22`).
  - **Input -> URL**: `useEffect(() => { ...params.set('search', debouncedSearch) ... params.set('page','1'); router.push('${pathname}?...') }, [debouncedSearch])` (`:25-34`). Dep list is `[debouncedSearch]` only — deliberately *not* `[searchParams, router, pathname]` — to avoid the same infinite-loop bug that `app/(protected)/admin/pages/_components/pages-search.tsx:26-35` suffers from. The RBAC parallel at `app/(protected)/admin/rbac/_components/shared/rbac-tab-search.tsx:14-54` is identical shape.
- Server applies the search via `where: search ? { name: { contains: search } } : {}` (`lib/queries/court.ts:18-24`).
- The `/admin/bookings` variant (`bookings-search.tsx:22-32`) has the **buggy** dep list (pushes on every keystroke, no debounce). Use the courts/rbac pattern, not the bookings one.

## 8. Venue vs Court - relationship

From `prisma/schema.prisma:30-76`:
- A `Venue` is a physical location (a sports complex). A `Court` is a single playable field/court *inside* a venue. `Court.venueId` FK -> `Venue.id` with `onDelete: Cascade`. In the live DB, 2 venues own all 72 court rows.
- A venue has no sport-type binding; the sport lives on the court (`Court.sportTypeId`). Multiple courts of different sports can live under one venue.
- Courts are not nested under venues in the URL tree (there is no `/admin/venues/[venueId]/courts` route). The admin courts page is a flat list with a `Venue` `<Select>` filter.
- Operating hours (`OperatingHours` model) are per `Court`, not per `Venue`. A venue's hours would be a derived view of all child courts' hours.
- Deleting a venue cascades to its courts (and through `Court.venueId` FK with `CASCADE`, then to `OperatingHours`, `BlockedSlot`, `Review`; `Booking.courtId` is `ON DELETE RESTRICT`, so venues with bookings cannot be deleted).

## What already exists for Task #4

- `lib/queries/venue.ts:1-23` - `getVenues()` returning ordered `VenueOption[]` (uuid, dbId, name, address, location). Reusable for the page's lookup. No paginated read.
- `actions/court-actions.ts:3` - `getVenueByUuid(uuid)` co-located in `lib/queries/court.ts:8-10`. Reusable.
- `lib/types.ts:31-36` - `Venue` type stub; the real admin DTO will want a richer shape (uuid, name, address, location, coordinates, createdAt, updatedAt, courtCount). Courts' `data/court-dto.ts:1-56` is the structural reference.
- `prisma/court-seed.ts:87-103` - `upsertVenue(tx, def)` can be lifted into a `prisma/venue-seed.ts` for venue insert/update continuity.
- Permissions to add: `pages.venues` (resource `pages`, action `venues`) in `lib/auth/permissions-seed.ts:5-65` + a `PAGES_VENUES` constant in `:97-151` + the key added to `ROLE_PERMISSION_KEYS.admin` (`:159-166`) and `super-admin` (`:167-175`).
- A `page` row insert in `prisma/seed.ts:140-172` (pathPattern `/admin/venues`, displayName `Manage Venues`, sortOrder 22, icon `map-pin`, requiredPermissionId of the new permission).

## What does NOT exist (gaps for the implementer)

- `app/(protected)/admin/venues/page.tsx` and `_components/` (search, pagination, add dialog, edit dialog, actions cell, table skeleton, loading.tsx).
- `actions/venue-actions.ts` (`addVenue`, `updateVenue`, `deleteVenue`) with `revalidatePath('/admin/venues')`.
- `lib/schemas/venue-schema.ts` - Zod schema + form state type. Mimic `lib/schemas/court-schema.ts:3-26`. Required fields: `name`, `address`, `location` (string); `coordinates` is a JSON object.
- `lib/queries/venue.ts` should be extended with a `getVenuesPaginated({page, pageSize, search})` matching `lib/queries/court.ts:12-76`. Courts' query uses `where: { name: { contains: search } }`; venues can do the same plus optional `address`/`location` columns.
- `data/venue-dto.ts` (and `VenueDTO` in `data/dto-types.ts`) for a clean DTO contract - courts uses `data/court-dto.ts:1-56`.
- New icons entry in `lib/icons/page-icons.ts` for the sidebar (the seed references keys like `settings`, `calendar`, `shield`, `file-text`, `home`, `dashboard`, `user`, `briefcase`, `log-in`, `list-ordered`, `key-round`; we need a `map-pin` (or similar) entry for venues).
- A `useDeleteVenue` (or inlined `startTransition + deleteVenue` in `VenueActionsCell`) plus a `showVenueDeleteSuccess` toast.
- Permission gate wiring: `requirePageAccess('/admin/venues')` is already covered by the parent layout - no extra per-page check - but the page must NOT need to manually call `requirePermission`.

## Reusable code references Phase 2 should copy/adapt

1. Courts page body - `app/(protected)/admin/courts/page.tsx:19-119`. Replace `getCourts` with `getVenuesPaginated`; drop the sportTypes lookup.
2. Courts search - `app/(protected)/admin/courts/_components/courts-search.tsx:1-48` (copy, rename, change placeholder to "Search venues...").
3. Courts pagination client - `app/(protected)/admin/courts/_components/courts-pagination-client.tsx:1-52` (copy, rename to `venues-pagination-client.tsx`).
4. Courts pagination UI - `app/(protected)/admin/courts/_components/courts-pagination.tsx:1-117` (copy, rename).
5. Courts table skeleton - `app/(protected)/admin/courts/_components/courts-table-skeleton.tsx:1-48` (copy, adjust columns: Name / Address / Location / Courts / Actions).
6. Courts loading.tsx - `app/(protected)/admin/courts/loading.tsx:1-17` (copy, rename header).
7. Add/Edit dialog + form - `add-court-dialog.tsx`, `add-court-form.tsx`, `edit-court-dialog.tsx`, `court-actions-cell.tsx`. Strip the `sportTypeUuid` Controller; keep `name`, `address`, `location`, `coordinates` (JSON).
8. Court server actions - `actions/court-actions.ts:43-203` (template for `addVenue`, `updateVenue`, `deleteVenue`).
9. Court query - `lib/queries/court.ts:12-76` (`getCourts` template) and `:78-131` (`getCourtById` template).
10. Court schema - `lib/schemas/court-schema.ts:1-26` (template for `venueFormSchema`).
11. Court DTO - `data/court-dto.ts:1-56` (template for `data/venue-dto.ts`).
12. With error handling - `lib/queries/errors.ts:4-14` `withErrorHandling` (wrap every new query in the page).
13. With access gating - `app/(protected)/layout.tsx:33-66` (already covers `/admin/venues` once the `page` row exists).

## Assumptions

- "Pagination and search" means the same `?page=`, `?pageSize=`, `?search=` URL pattern that courts uses, with the same UI shell. Not shadcn's `components/ui/pagination.tsx` (task #3's separate concern).
- Search should match on `name` at minimum; including `address` is reasonable since both are short varchar fields and venues have only 2 rows.
- "CRUD" includes the four operations: list, add, edit, delete. Delete should refuse when there are existing bookings on any court under the venue (booking.courtId is RESTRICT).
- The `/admin/venues` page is independent of `/admin/courts` - they are sibling tabs in the sidebar, not nested routes. Editing a venue does not require touching court rows.
- The courts page's per-row "Add Court" select still works even if a venue is created on the venues page; courts fetches `getVenues()` fresh on every request (`actions/court-actions.ts:71-76` revalidates `/admin/courts`, so newly added venues will appear).

## Unknowns

- **A. Does the new admin page need a per-venue list of courts?** Task says "CRUD operations" with no sub-list requirement, but a typical admin "manage venues" page surfaces a `Court count` column. The `Court` table has `venueId` so the count is a trivial `prisma.court.count({where:{venueId}})` per row (N+1 risk on big tables - could be done as a single `groupBy` query and merged in code).
- **B. What does "edit venue" allow changing?** `name`, `address`, `location`, `coordinates` (address may have a downstream effect on court rows because the courts page copies `selectedVenue.address` into the new court's `location` field at `add-court-form.tsx:62-64` and `edit-court-dialog.tsx:72-74`). Editing `address` is therefore a soft signal to existing courts, but the existing court rows are not auto-updated.
- **C. Should `coordinates` be a JSON object (typed) or two number fields (lat/lng)?** Schema is `Json?`; the courts form uses stringified URLs only. There is no precedent for typed lat/lng input on the admin side. The simplest path is a single `Input` that accepts `{"lat":14.5,"lng":121.0}` and validates parseability, or two `<Input type="number">`s for lat/lng that compose on submit.
- **D. Cascade delete UX.** Venue delete cascades to courts; if any of those courts have bookings, the DB will throw (booking.courtId RESTRICT). Should the action attempt the delete and surface the FK error, or pre-check `prisma.booking.findFirst({where:{court:{venueId}}})` and refuse with a message? Both are acceptable; pre-check is friendlier.

## Recommended fix (minimal, planning-only - do not implement yet)

- Add `pages.venues` permission (resource `pages`, action `venues`) to `lib/auth/permissions-seed.ts:5-65` and `PERMISSIONS` (`:97-151`).
- Add the key to `ROLE_PERMISSION_KEYS.admin` and `'super-admin'` (`lib/auth/permissions-seed.ts:159-189`).
- Add a `page` row to `prisma/seed.ts:140-172` and run a follow-up `prisma db seed` so the `page` table has `/admin/venues` (`sortOrder 22`, `icon 'map-pin'`, `requiredPermissionId` -> the new permission).
- Create the venue page tree under `app/(protected)/admin/venues/` mirroring the courts page (page.tsx, _components/{venues-search, venues-pagination, venues-pagination-client, add-venue-dialog, add-venue-form, edit-venue-dialog, venue-actions-cell, venue-table-skeleton}.tsx, loading.tsx).
- Create `actions/venue-actions.ts` mirroring `actions/court-actions.ts:43-203`.
- Create `lib/schemas/venue-schema.ts` and extend `lib/queries/venue.ts` with a paginated reader.
- Create `data/venue-dto.ts` and add a `VenueDTO` type to `data/dto-types.ts`.
- Add a `map-pin` icon key in `lib/icons/page-icons.ts` (or reuse an existing one if a venue-appropriate key already exists).
- Toast helpers: either parameterize `showDeleteSuccess(label, name)` or add `showVenueDeleteSuccess(name)`.
- Tests: write `tests/admin-venues-crud.spec.ts` and `tests/admin-venues-pagination-search.spec.ts` modeled on the two courts tests (`tests/admin-courts-crud.spec.ts`, `tests/admin-courts-pagination-search.spec.ts`).

## One-sentence summary

Task #4 is greenfield except for a thin `lib/queries/venue.ts` and `Venue` model: mirror the courts page's `page.tsx + _components` folder, the `actions/court-actions.ts` server-action shape, the `lib/schemas/court-schema.ts` Zod layout, and the `lib/queries/court.ts` paginated reader, after first seeding a new `pages.venues` permission and a `/admin/venues` row in the `page` table so the existing `requirePageAccess` gate will let the route render.
