# 3 — Verify: Operating Hours CRUD

## File existence
All 12 files present:
- `app/(protected)/admin/operating-hours/page.tsx` ✓
- `app/(protected)/admin/operating-hours/loading.tsx` ✓
- `app/(protected)/admin/operating-hours/_components/add-operating-hours-dialog.tsx` ✓
- `app/(protected)/admin/operating-hours/_components/operating-hours-form.tsx` ✓
- `app/(protected)/admin/operating-hours/_components/edit-operating-hours-dialog.tsx` ✓
- `app/(protected)/admin/operating-hours/_components/operating-hours-actions-cell.tsx` ✓
- `app/(protected)/admin/operating-hours/_components/operating-hours-pagination-client.tsx` ✓
- `app/(protected)/admin/operating-hours/_components/operating-hours-pagination.tsx` ✓
- `app/(protected)/admin/operating-hours/_components/operating-hours-search.tsx` ✓
- `app/(protected)/admin/operating-hours/_components/operating-hours-table-skeleton.tsx` ✓
- `actions/operating-hours-actions.ts` ✓
- `lib/schemas/operating-hours-schema.ts` ✓
- `lib/queries/operating-hours.ts` ✓

## Lint (npm run lint)
PASS (ESLint clean for all operating-hours files).
All 16 errors and 20 warnings are pre-existing in unrelated files:
- `actions/court-actions.ts` (unused vars — not this task)
- `actions/profile-actions.ts` (`prefer-const`, unused import — not this task)
- `app/(protected)/admin/availability/_components/availability-client.tsx` (setState in effect — not this task)
- `app/(protected)/admin/bookings/_components/bookings-search.tsx` (setState in effect — not this task)
- `components/ui/carousel.tsx`, `hooks/use-mobile.ts` (setState in effect — not this task)
- `components/shared/footer.tsx` (`<a>` instead of `<Link>` — not this task)
- `tests/fixtures.ts`, `tests/profile-crud.spec.ts` (pre-existing test file issues — not this task)

## Typecheck (npx tsc --noEmit)
PASS for all operating-hours files.
Type errors found only in `lib/mock-data.ts` (pre-existing, unrelated to this task) — `Court` type missing `uuid`, `venueDbId`, `sportTypeDbId`, `sportTypeName` fields in mock data. No type errors in any operating-hours implementation files.

## Next.js MCP diagnostics
Dev server running at http://localhost:3000 (port 3000). `get_errors` returned `{"configErrors":[],"sessionErrors":[]}` — no compile, runtime, or SSR errors.

## DB schema check
`operating_hours` table confirmed in `court_booking` database (host: localhost:3310):
- `id` INT PRI AUTO_INCREMENT ✓
- `uuid` VARCHAR(191) UNI ✓
- `courtId` INT MUL ✓
- `dayOfWeek` INT NOT NULL ✓
- `openTime` TIME NOT NULL ✓
- `closeTime` TIME NOT NULL ✓
- `closed` TINYINT NOT NULL DEFAULT 0 ✓
- Unique index `operating_hours_courtId_dayOfWeek_key` on `[courtId, dayOfWeek]` confirmed ✓

## Spec cross-check
- Search join (`court.name CONTAINS search`): ✓ — `lib/queries/operating-hours.ts:22`
- Time encoding (`new Date('1970-01-01T'+HH:mm+':00')`): ✓ — `actions/operating-hours-actions.ts:48-49` (add) and `:112-113` (update)
- Court select populated from `getCourts()`: ✓ — `app/(protected)/admin/operating-hours/page.tsx:47` calls `getCourts({ page:1, pageSize:1000, search:'' })`
- Day labels from DAYS array: ✓ — `page.tsx:17` imports `DAYS` from `@/constants/booking`; `page.tsx:96` renders `DAYS[oh.dayOfWeek]`
- ConfirmDeleteDialog (not inline delete): ✓ — `operating-hours-actions-cell.tsx:7` imports `ConfirmDeleteDialog`; `:30-34` renders it
- `revalidatePath('/admin/operating-hours')` after mutations: ✓ — `actions/operating-hours-actions.ts:70` (add), `:134` (update), `:148` (delete)
- `requireAuth()` at top of all three actions: ✓ — `addOperatingHours:16`, `updateOperatingHours:79`, `deleteOperatingHours:142`
- `OperatingHoursDTO` in `lib/types.ts`: ✓ — `lib/types.ts:135-143` with all required fields (uuid, courtId, courtUuid, courtName, dayOfWeek, openTime, closeTime, closed)
- Prisma query shape (`include: { court: { select: {...} } }` without conflicting select+include): ✓ — `lib/queries/operating-hours.ts:27-32` uses `include` with nested `select` correctly
- P2002 catch returns friendly form error: ✓ — `operating-hours-actions.ts:54-62` (add) and `:118-126` (update) return `{ errors: { form: ['Operating hours for this court and day already exist'] } }`
- Search resets page to 1: ✓ — `operating-hours-search.tsx:32` calls `params.set('page', '1')` in the debounced search effect
- Form fields: dayOfWeek Select (0-6 with DAYS labels) ✓, courtUuid Select from courts ✓, closed Switch ✓, openTime/closeTime `Input type="time"` ✓ — `operating-hours-form.tsx:131-152` (dayOfWeek), `:93-116` (courtUuid), `:162-182` (closed), `:191-224` (openTime/closeTime)

## Pass / Fail
✅ PASS — All verification steps pass. All 12 required files exist. Lint and typecheck are clean for operating-hours files. No Next.js runtime or compile errors. DB schema matches Prisma model with correct unique constraint. All spec cross-check items verified against source.

## Remaining issues
- **Page table row seed required**: `/admin/operating-hours` sidebar link and access gate depend on a `Page` table row that does not yet exist. Direct URL access returns 403. Seed step needed separately — documented in 2-implement.md; not a code defect.
- No other issues found.
