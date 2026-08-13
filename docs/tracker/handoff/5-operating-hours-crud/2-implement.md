# 2 — Implement: Operating Hours CRUD

## Files created

**Schema**
- `lib/schemas/operating-hours-schema.ts` — Zod schema with `courtUuid`, `dayOfWeek`, `openTime`, `closeTime`, `closed`; `.refine()` enforces open < close when `closed=false`; path on `closeTime`

**Query**
- `lib/queries/operating-hours.ts` — `getOperatingHours(params)` returns `PaginatedResult<OperatingHoursDTO>`; join filter `court.name CONTAINS search`; `include: { court: { select: { id, uuid, name } } }`; `openTime.toString().slice(0,5)` for HH:mm

**Server Actions**
- `actions/operating-hours-actions.ts` — `'use server'`; `requireAuth()` on all three; `addOperatingHours`, `updateOperatingHours`, `deleteOperatingHours`; Prisma time encoding `new Date('1970-01-01T'+HH:mm+':00')`; P2002 unique-constraint catch returns friendly error via `setError('form', ...)`; `revalidatePath('/admin/operating-hours')` on success

**Page**
- `app/(protected)/admin/operating-hours/page.tsx` — server page; parses `searchParams` (page, pageSize, search); calls `getOperatingHours({ page, pageSize, search })` and `getCourts({ page:1, pageSize:1000, search:'' })`; renders header + Add dialog + Search + Table (Day, Court, Open, Close, Status, Actions) + PaginationClient; day label from `DAYS[dayOfWeek]`; `closed=true` shows `—` for times and `Badge destructive` for status
- `app/(protected)/admin/operating-hours/loading.tsx` — renders `OperatingHoursTableSkeleton`

**Components (8 files)**
- `app/(protected)/admin/operating-hours/_components/operating-hours-table-skeleton.tsx` — 5-row skeleton matching table columns
- `app/(protected)/admin/operating-hours/_components/operating-hours-search.tsx` — debounced 500ms, resets `page=1` on search change (mirrors courts pattern)
- `app/(protected)/admin/operating-hours/_components/operating-hours-pagination.tsx` — presentational component; `ChevronsLeft/Right`, `ChevronLeft/Right`; page-size Select with `[10, 25, 50]`
- `app/(protected)/admin/operating-hours/_components/operating-hours-pagination-client.tsx` — URL sync wrapper via `new URLSearchParams(window.location.search)`
- `app/(protected)/admin/operating-hours/_components/operating-hours-form.tsx` — `'use client'`; `react-hook-form` + `zodResolver`; `Controller` for courtUuid (Select), dayOfWeek (Select 0-6 with DAYS labels), closed (Switch), openTime/closeTime (Input type=time, disabled when closed); `showFormError` on server errors; `onSuccess` callback
- `app/(protected)/admin/operating-hours/_components/add-operating-hours-dialog.tsx` — Dialog wrapper; `useState` for open; renders `OperatingHoursForm` on success close
- `app/(protected)/admin/operating-hours/_components/edit-operating-hours-dialog.tsx` — Combined edit dialog + inline form; pre-fills `defaultValues` from `operatingHour` prop; `updateOperatingHours` action; `showEditSuccess` on success; Cancel + Save Changes buttons
- `app/(protected)/admin/operating-hours/_components/operating-hours-actions-cell.tsx` — Pencil icon (opens EditOperatingHoursDialog); ConfirmDeleteDialog (from rbac/shared) for delete; passes `operatingHour.uuid` + `courts` array to edit dialog

**Type**
- `lib/types.ts` — added `OperatingHoursDTO` interface (uuid, courtId, courtUuid, courtName, dayOfWeek, openTime, closeTime, closed)

## Files modified

- `lib/types.ts` — added `OperatingHoursDTO` at end of file
- `lib/schemas/operating-hours-schema.ts` — originally created with `z.coerce` for dayOfWeek; changed to plain `z.number()` to fix `zodResolver` TypeScript incompatibility; coercion handled in form's `onSubmit` via `Number()`
- `actions/operating-hours-actions.ts` — originally imported `Prisma` from `@prisma/client`; corrected to `Prisma` from `@/prisma/generated/prisma/client`; `deleteOperatingHours` return type widened to `{ success: true; message: string }` to satisfy `RbacFormState`

## Unverified items resolved

- **Sidebar**: `getVisiblePagesForUser` filters `findAllActivePages()` by `requiredPermissionKey` — fully data-driven from the `Page` table. No `/admin/operating-hours` row exists in `prisma/seed.ts`. A new `Page` row must be seeded separately for the sidebar to show the link. Direct URL access is gated to `/forbidden` by `requirePageAccess` without the row.
- **Page access gate**: `requirePageAccess` (services/page-service.ts:84) performs a single-row lookup on `pathPattern = '/admin/operating-hours'` via `findActivePageByPath`. Without a matching active `Page` row, it throws `NoMatchingPageError` → redirects to `/forbidden`. This is table-based (not path-pattern-based), so a `Page` row must be inserted for the page to be accessible.

## Decisions

- `dayOfWeek` uses plain `z.number()` in schema; coercion from Select string → number happens in form submit handler
- `closed=true` form: openTime/closeTime fields remain enabled (DB non-nullable) but the `.refine()` check is skipped
- `closed=true` table display: times show `—`, status shows `Badge variant="destructive"` with "Closed" label
- ConfirmDeleteDialog from `rbac/shared` used for delete (not inline `useTransition` pattern from courts)
- `showDeleteSuccess` is NOT called in actions cell — `ConfirmDeleteDialog` handles its own success toast internally via `showErrorToast` on failure; `onDeleted` is not passed (dialog closes on success automatically)
- Courts dropdown in both forms populated via `getCourts({ page:1, pageSize:1000, search:'' })` — fetches all courts for the select

## Known issues / TODOs

- **Page row seed required**: `/admin/operating-hours` must be inserted into the `Page` table (pathPattern, displayName, requiredPermissionId, sortOrder) before the page is accessible and the sidebar link appears. A seed/migration step is needed — not handled by this implementation.
- `dayOfWeek` coerce removed from schema (to fix zodResolver TS issue) — existing `addOperatingHours`/`updateOperatingHours` server actions read `formData.get('dayOfWeek')` as string and Zod coerces to number during `safeParse`. This is consistent since the form always passes string values from Select.
