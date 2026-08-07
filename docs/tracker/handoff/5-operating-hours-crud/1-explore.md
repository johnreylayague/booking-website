# 1 — Explore: Operating Hours CRUD

## Task
Create Operating Hours page CRUD operations, pagination and search. Make this as reference: `/admin/courts` file app route on Manage Courts page.

## Existing model (Prisma)
```prisma
model OperatingHours {
  id        Int      @id @default(autoincrement())
  uuid      String   @unique @default(uuid())
  courtId   Int
  dayOfWeek Int                                    // 0-6, 0 = Sunday
  openTime  DateTime @db.Time
  closeTime DateTime @db.Time
  closed    Boolean  @default(false)

  court Court @relation(fields: [courtId], references: [id], onDelete: Cascade)

  @@unique([courtId, dayOfWeek])
  @@index([courtId])
  @@map("operating_hours")
}
```
- `dayOfWeek`: Int 0-6 (0 = Sunday, matching JS `Date.getDay()`)
- `openTime`/`closeTime`: `DateTime @db.Time` — stored as time-only, no date component
- Relation: `court Court @relation(fields: [courtId], references: [id], onDelete: Cascade)`

## Confirmation: no UI/action/schema/query exists yet
All four targeted existence checks returned empty:
- `app/(protected)/admin/operating-hours/**` — no directory (Glob: no files found)
- `lib/schemas/operating-hours-schema.ts` — does not exist (Glob: no files found)
- `lib/queries/operating-hours.ts` — does not exist (Glob: no files found)
- `actions/operating-hours-actions.ts` — does not exist (Glob: no files found)
- `lib/types.ts` — no `OperatingHours` type entry (Grep of operating-hours came back only from schema/prisma/court-queries/backend service files, not from a standalone type)

## Reference files to copy (courts pattern)

| Reference file | What it does |
|---|---|
| `app/(protected)/admin/courts/page.tsx:1-119` | Server page; parses `searchParams` (page/pageSize/search); calls `getCourts`; renders table with Badge, Actions cell, pagination client, search |
| `app/(protected)/admin/courts/loading.tsx:1-17` | Skeleton wrapper; renders `<CourtsTableSkeleton />` |
| `app/(protected)/admin/courts/_components/add-court-dialog.tsx:1-47` | Dialog wrapper; `useState` for open; `Dialog` from shadcn; renders `AddCourtForm` on success close |
| `app/(protected)/admin/courts/_components/add-court-form.tsx:1-291` | `'use client'` form; `useForm` + `Controller` for each field; `zodResolver`; `useTransition` for submit; calls `addCourt` server action; `showFormError` on failure |
| `app/(protected)/admin/courts/_components/edit-court-dialog.tsx:1-314` | Combined edit dialog + form; `open`/`onOpenChange` props; `updateCourt` action; `showEditSuccess` on success |
| `app/(protected)/admin/courts/_components/court-actions-cell.tsx:1-62` | Row actions: Pencil (opens EditCourtDialog) + Trash2 (calls `deleteCourt` inline with `useTransition`); `showDeleteSuccess` on success |
| `app/(protected)/admin/courts/_components/courts-pagination-client.tsx:1-52` | URL sync wrapper; `useRouter`/`usePathname`; `new URLSearchParams`; calls `onPageChange`/`onPageSizeChange` which push to router |
| `app/(protected)/admin/courts/_components/courts-pagination.tsx:1-117` | Presentational pagination; `ChevronsLeft/Right`, `ChevronLeft/Right` icons; page count display; page size Select with `PAGE_SIZE_OPTIONS = [10, 25, 50]` |
| `app/(protected)/admin/courts/_components/courts-search.tsx:1-48` | Debounced search input; `useSearchParams` + `useEffect` for URL sync; `useDebounce(searchValue, 500)`; resets page to 1 on search |
| `app/(protected)/admin/courts/_components/courts-table-skeleton.tsx:1-48` | 5-row skeleton table using `Skeleton` component; columns match the actual table header |
| `actions/court-actions.ts:1-203` | `'use server'`; `addCourt`/`updateCourt`/`deleteCourt`; `requireAuth`; Zod validation; `getSportTypeByUuid`/`getVenueByUuid`; `revalidatePath('/admin/courts')` |
| `lib/schemas/court-schema.ts:1-26` | `courtFormSchema` (z.object); `CourtFormData` (z.infer); `CourtFormState` (`errors?: Record<string,string[]>, message?, success?`) |
| `lib/queries/court.ts:1-131` | `getCourts(params: PaginationParams): PaginatedResult<Court>` with `where: { name: { contains: search } }`; Prisma `include: { venue, sportType, operatingHours }`; maps DB court to DTO; `openTime`/`closeTime` read as `.toString().slice(0, 5)` (HH:mm string) |
| `lib/types.ts:1-133` | `PaginationParams` (`page, pageSize, search?`); `PaginatedResult<T>` (`items, total, page, pageSize, totalPages`); `Court` type with `operatingHours` array |
| `lib/hooks.ts:1-12` | `useDebounce<T>(value: T, delay: number): T` — `setTimeout`/`clearTimeout` pattern |
| `lib/utils/toast-utils.ts:1-56` | `showFormError`, `showEditSuccess(label)`, `showDeleteSuccess(label)` — all use sonner toast with `top-right` position and `bg-green-600`/`bg-red-600` classes |
| `lib/queries/venue.ts:1-23` | `VenueOption` (`uuid, dbId, name, address, location`); `getVenues()` returns all venues ordered by name |
| `lib/queries/sport-type.ts:1-17` | `SportTypeOption` (`uuid, name`); `getSportTypes()` returns all sport types ordered by name |
| `app/(protected)/admin/layout.tsx:1-31` | Renders `AdminSidebar` with `visibleHrefs` (derived from `getVisiblePagesForUser`); `p-8` content padding |

## Naming conventions (from docs/workflow/03-developer-guide.md)

| Item | Convention | Operating Hours filename |
|---|---|---|
| Server actions | `*-actions.ts` | `actions/operating-hours-actions.ts` |
| Zod schemas | `*-schema.ts` | `lib/schemas/operating-hours-schema.ts` |
| DB queries | `*.ts` in `lib/queries/` | `lib/queries/operating-hours.ts` |
| Add dialog | `add-*-dialog.tsx` | `add-operating-hours-dialog.tsx` |
| Add form | `*-form.tsx` | `operating-hours-form.tsx` |
| Edit dialog | `edit-*-dialog.tsx` | `edit-operating-hours-dialog.tsx` |
| Actions cell | `*-actions-cell.tsx` | `operating-hours-actions-cell.tsx` |
| Search | `*-search.tsx` | `operating-hours-search.tsx` |
| Pagination client | `*-pagination-client.tsx` | `operating-hours-pagination-client.tsx` |
| Pagination | `*-pagination.tsx` | `operating-hours-pagination.tsx` |
| Table skeleton | `*-table-skeleton.tsx` | `operating-hours-table-skeleton.tsx` |
| Admin page | `app/(protected)/admin/*/page.tsx` | `app/(protected)/admin/operating-hours/page.tsx` |

## File creation list (Operating Hours)

```
app/(protected)/admin/operating-hours/
  page.tsx                          ← copy from courts/page.tsx
  loading.tsx                       ← copy from courts/loading.tsx
  _components/
    add-operating-hours-dialog.tsx  ← copy from courts/_components/add-court-dialog.tsx
    operating-hours-form.tsx        ← copy from courts/_components/add-court-form.tsx (adapted)
    edit-operating-hours-dialog.tsx ← copy from courts/_components/edit-court-dialog.tsx
    operating-hours-actions-cell.tsx← copy from courts/_components/court-actions-cell.tsx
    operating-hours-pagination-client.tsx ← copy from courts/_components/courts-pagination-client.tsx
    operating-hours-pagination.tsx   ← copy from courts/_components/courts-pagination.tsx
    operating-hours-search.tsx      ← copy from courts/_components/courts-search.tsx
    operating-hours-table-skeleton.tsx ← copy from courts/_components/courts-table-skeleton.tsx
actions/
  operating-hours-actions.ts        ← copy from actions/court-actions.ts
lib/
  schemas/
    operating-hours-schema.ts      ← new
  queries/
    operating-hours.ts             ← new
lib/
  types.ts                          ← ADD OperatingHoursDTO interface (no changes to existing types needed, just add)
```

## Form schema (Zod)

```typescript
// lib/schemas/operating-hours-schema.ts
import { z } from 'zod';

export const operatingHoursFormSchema = z.object({
  courtUuid: z.string().min(1, 'Court is required'),
  dayOfWeek: z.number().int().min(0).max(6),
  openTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format (HH:mm)'),
  closeTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format (HH:mm)'),
  closed: z.boolean(),
}).refine(
  (data) => {
    if (data.closed) return true;
    return data.openTime < data.closeTime;
  },
  {
    message: 'Open time must be before close time',
    path: ['closeTime'],
  }
);

export type OperatingHoursFormData = z.infer<typeof operatingHoursFormSchema>;

export type OperatingHoursFormState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
} | null;
```

## Time encoding (HH:mm ↔ DateTime @db.Time)

**Writing to DB** (`actions/court-actions.ts:111-112`):
```typescript
openTime: new Date(`1970-01-01T${oh.openTime}:00`),
closeTime: new Date(`1970-01-01T${oh.closeTime}:00`),
```
Pattern: prefix `'1970-01-01T'` + `HH:mm` + `':00'` to construct a full ISO string that Prisma coerces to `DateTime @db.Time`.

**Reading from DB** (`lib/queries/court.ts:62-63`):
```typescript
openTime: oh.openTime.toString().slice(0, 5),  // "06:00"
closeTime: oh.closeTime.toString().slice(0, 5),
```
Pattern: `.toString().slice(0, 5)` extracts `HH:mm` from the Date object representation (e.g. `"1970-01-01T06:00:00.000Z"` → `"06:00"`).

**dayOfWeek encoding**: Prisma stores as plain `Int 0-6`. Courts code uses `0 = Sunday` (matching JS `Date.getDay()`). Operating Hours table should display day name from array: `['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']`.

## Search field

Operating Hours has no `name` field. Courts uses `where: { name: { contains: search } }` but Operating Hours must join through `Court`:
```typescript
where: search
  ? { court: { name: { contains: search } } }
  : {}
```
**Recommendation**: search by `courtName` — the court name is the most meaningful label for an Operating Hours row. The table should show `Court Name` as the searchable column. Since courts are selected via a dropdown (no free-text court creation), this join-based search is the correct approach.

## Confirm-delete

**Recommendation**: use the new `ConfirmDeleteDialog` from `app/(protected)/admin/rbac/_components/shared/confirm-delete-dialog.tsx` from the start.

Courts currently uses inline `deleteCourt` with `useTransition` + `showDeleteSuccess` in `court-actions-cell.tsx`. Task #3 is already scheduled to migrate all admin pages to the shared shadcn `AlertDialog` + `ConfirmDeleteDialog` pattern. Starting Operating Hours with this pattern avoids a future migration.

Key notes on `ConfirmDeleteDialog`:
- Props: `label`, `entity`, `onConfirm: () => Promise<RbacFormState>`, `triggerVariant?: 'icon'|'text'`, `onDeleted?`
- Handles `isPending` state, toast on failure, `onDeleted` callback for re-rendering
- Inline `TrashIcon` SVG — no extra import needed
- Requires `RbacFormState` type from `@/lib/schemas/rbac-schema` — adapt to `OperatingHoursFormState`

## End-to-end flow

```
User navigates to /admin/operating-hours
  └─ admin/layout.tsx:19-28 — renders AdminSidebar (page access checked by parent layout)
  └─ page.tsx:29-40 — parses searchParams (page, pageSize, search)
       └─ getOperatingHours({ page, pageSize, search }) — lib/queries/operating-hours.ts
            └─ Prisma: WHERE court.name CONTAINS search (join), skip/take pagination
       └─ getCourts() — populates court select dropdown in the form
  └─ Table renders: Day, Court (searchable), Open Time, Close Time, Closed, Actions
  └─ CourtsSearch — debounced 500ms, resets page to 1 on type, syncs ?search= URL param
  └─ OperatingHoursPaginationClient — syncs ?page= and ?pageSize= URL params

User clicks "Add Operating Hours"
  └─ AddOperatingHoursDialog opens (Dialog from shadcn/ui)
       └─ OperatingHoursForm — react-hook-form with zodResolver
            └─ Controller for courtUuid (Select from courts list), dayOfWeek (Select 0-6), openTime, closeTime, closed
            └─ on submit: useTransition → addOperatingHours(formData)
                 └─ server action: validate with operatingHoursFormSchema.safeParse
                 └─ resolve courtUuid → courtDbId via getCourtByUuid
                 └─ convert HH:mm → new Date('1970-01-01T'+HH:mm+':00')
                 └─ prisma.operatingHours.create({ data: { courtId, dayOfWeek, openTime, closeTime, closed } })
                 └─ revalidatePath('/admin/operating-hours')
                 └─ return { message, success }

User clicks pencil icon on a row
  └─ OperatingHoursActionsCell — setEditOpen(true)
       └─ EditOperatingHoursDialog — pre-filled form via defaultValues
            └─ on submit: useTransition → updateOperatingHours(uuid, formData)
                 └─ same validation + time encoding pattern
                 └─ prisma.operatingHours.update({ where: { uuid }, data: { ... } })
                 └─ revalidatePath('/admin/operating-hours')
                 └─ showEditSuccess toast

User clicks trash icon on a row
  └─ ConfirmDeleteDialog (AlertDialog) — shows "Delete Operating Hours?" confirmation
       └─ onConfirm → deleteOperatingHours(uuid)
            └─ prisma.operatingHours.delete({ where: { uuid } })
            └─ revalidatePath('/admin/operating-hours')
            └─ showDeleteSuccess toast (inside ConfirmDeleteDialog)
```

## Assumptions

- Implement phase will use `courtUuid` select (populated from `getCourts()`) — court selection is required, not free-text
- `closed=true` rows still need valid `openTime`/`closeTime` values — default to `'00:00'`/`'00:00'` when `closed=true` (no time needed but DB column is non-nullable; the `.refine()` only validates when `closed=false`)
- search by `courtName` requires Prisma relation filter: `where: { court: { name: { contains: search } } }`
- Each court has at most 7 OperatingHours rows (one per day 0-6), enforced by `@@unique([courtId, dayOfWeek])`
- Day-of-week display: `['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][dayOfWeek]`
- Time display format in table: `"HH:mm"` (e.g. "06:00" to "22:00"), not a DateTime string
- The `closed` toggle in the form: when `closed=true`, the openTime/closeTime fields should still be rendered (required DB columns) but the `.refine()` should skip the open < close check

## Unverified

- **Sidebar auto-rendering**: Whether `AdminSidebar` automatically picks up a new `/admin/operating-hours` route from the `Page` table, or if a new `Page` database row must be inserted. Check `services/page-service.ts` and `getVisiblePagesForUser` for whether the sidebar is fully data-driven.
- **Page access gate**: The courts page relies on `requirePageAccess('/admin/courts')` being called in the parent `app/(protected)/layout.tsx`. If `/admin/operating-hours` is not in the `Page` table, the parent layout will redirect to forbidden. The Implement phase must either add a `Page` row for `/admin/operating-hours` or verify the gate is path-pattern-based.
