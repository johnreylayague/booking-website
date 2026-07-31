# Surface the `icon` column on /admin/pages

## Objective

Make the existing `page.icon` column visible and editable from the `/admin/pages` RBAC tab. Today the column exists in the DB, in the DTOs, and in the sidebar rendering — but the admin table does not show it and the Add/Edit dialogs do not set it. After this change an admin can see and pick an icon for each page row, and the chosen icon is persisted on create/update.

## Current Behavior

- `page.icon` column exists and is seeded for every row (`prisma/schema.prisma:386`, `prisma/seed.ts:151-193`). 14 admin/staff/customer UI rows already carry an icon key — verified via `SELECT pathPattern, icon, sortOrder FROM page`.
- `PageDTO.icon` is present and returned by every query in `lib/queries/pages.ts:14-44, 46-66`.
- `components/admin/admin-sidebar.tsx:46` resolves the icon via `getPageIcon(dbPage.icon)` — so the sidebar already honors the DB value.
- The `/admin/pages` table does **not** show an `Icon` column:
  - `app/(protected)/admin/pages/_components/pages-tab.tsx:43-51` — headers are `Path | Name | Permission | Type | Order | Active | Actions` (7 cols).
  - `app/(protected)/admin/pages/_components/pages-tab.tsx:62-92` — only those 7 cells per row.
- The Add/Edit dialogs do **not** include an icon input:
  - `app/(protected)/admin/pages/_components/page-form-dialog.tsx:72-97` — `addForm` and `editForm` defaults omit `icon`.
  - `app/(protected)/admin/pages/_components/page-form-dialog.tsx:127-155` — neither submit handler reads or writes `icon` in FormData.
- `lib/schemas/page-schema.ts:74-95` — `pageFormSchema` and `pageUpdateSchema` have no `icon` field.
- `lib/actions/rbac/page-actions.ts:60-71, 112-123` — `addPage` / `updatePage` never set the `icon` column.
- The icon map already lives at `lib/icons/page-icons.ts:37-53` (`PAGE_ICONS`, typed `PageIconKey` union at line 55). It is the single source of truth for which keys are valid.

Net effect: an admin can edit a page row and confirm the change, but the `icon` cell stays whatever the seed put there, and newly created pages fall back to the `LayoutDashboard` default via `getPageIcon(null)` (`lib/icons/page-icons.ts:67`).

## Approach

Treat `icon` as a regular, optional, controlled field. Reuse the existing `PageIconKey` union from `lib/icons/page-icons.ts` as the validator — that way the form, the schema, and the sidebar all agree on which keys are legal. No DB change. No new files. No new icons.

1. Extend the Zod schemas with `icon: pageIconKeySchema`. Reuse `PageIconKey`.
2. Read `icon` from FormData in both `addPage` and `updatePage`, persist it on the Prisma write.
3. Add an `Icon` column to the pages table; render the resolved lucide component (preview) plus the key, mirroring how `pathPattern` is shown.
4. Add a single-select dropdown to both Add and Edit dialogs; options come from `Object.keys(PAGE_ICONS)` — no hardcoded list, no new icons.

### Why a select, not a free-text input

The DB stores a free string. If we let admins type, typos silently fall back to the default icon (`getPageIcon` returns `LayoutDashboard` for unknown keys, `lib/icons/page-icons.ts:67-71`). The select eliminates that class of bug — only resolvable keys are offered. If a future contributor adds a new key to `PAGE_ICONS`, it automatically appears in the dropdown.

### Why `icon` is nullable on input

`pageIconKeySchema` accepts `''` (empty string from FormData) → coerced to `null` → persisted as `null` → sidebar shows `LayoutDashboard`. This matches today's behavior for newly added pages without icons and keeps the column nullable at the DB level (`prisma/schema.prisma:386`).

## Affected Files

| File | Change |
| ---- | ------ |
| `lib/schemas/page-schema.ts` | Add `pageIconKeySchema`; add `icon` to both `pageFormSchema` and `pageUpdateSchema` |
| `lib/actions/rbac/page-actions.ts` | Read `icon` from FormData in `addPage` and `updatePage`; pass to Prisma `create` / `update` |
| `app/(protected)/admin/pages/_components/pages-tab.tsx` | Add `Icon` column header + cell that resolves the key via `getPageIcon` and shows the key as muted text |
| `app/(protected)/admin/pages/_components/page-form-dialog.tsx` | Add an `icon` `<Select>` field in both Add and Edit forms, populated from `Object.keys(PAGE_ICONS)`; reset on Add; prefill on Edit |

No change to: `lib/dto/page.ts` (already has `icon`), `lib/queries/pages.ts` (already selects `icon`), `lib/icons/page-icons.ts` (already exports `PageIconKey`), `prisma/schema.prisma` (already has the column), `prisma/seed.ts` (already seeds it), `components/admin/admin-sidebar.tsx` (already resolves it).

## Steps

- [x] 1. In `lib/schemas/page-schema.ts`, import `PageIconKey` from `@/lib/icons/page-icons` and add `pageIconKeySchema` (optional, coerce `''` → `null`, validate against the union, max 64 chars). Add `icon: pageIconKeySchema` to `pageFormSchema` and `pageUpdateSchema`.
- [x] 2. In `lib/actions/rbac/page-actions.ts`, add `icon: formData.get('icon') ?? ''` to the `raw` object in both `addPage` and `updatePage`. Pass `data.icon` to `prisma.page.create` and `prisma.page.update`. Keep the same coercion pattern already used for `description` (empty string → `null`).
- [x] 3. In `app/(protected)/admin/pages/_components/pages-tab.tsx`, import `getPageIcon` and `LayoutDashboard` from `lucide-react`/`@/lib/icons/page-icons`. Add `<TableHead>Icon</TableHead>` between `Name` and `Permission`. Add a `<TableCell>` that renders the resolved component + the key as muted text; bump `colSpan` from `7` to `8` for the empty-state row.
- [x] 4. In `app/(protected)/admin/pages/_components/page-form-dialog.tsx`, import `PAGE_ICONS`. Build `iconOptions` once via `useMemo` from `Object.keys(PAGE_ICONS)`. Add `icon: ''` to the Add `defaultValues` and `icon: page?.icon ?? ''` to the Edit `defaultValues`. Append `fd.set('icon', data.icon)` in both submit handlers. Add the `<Controller name="icon">` `<Field>` with a `<Select>` in both forms (placed after Display name, before Sort order, inside the existing 2-col grid for visual balance — or full-width below Display name; pick whichever matches the existing density best in implementation).
- [x] 5. `npx tsc --noEmit` — zero errors.
- [x] 6. `npm run lint` — zero issues in the touched files.
- [x] 7. `next-devtools get_errors` — empty.
- [x] 8. DB sanity: `SELECT pathPattern, icon FROM page WHERE pathPattern IN ('/admin/rbac', '/admin/pages')` returns the expected keys before the change, still returns them after.
- [x] 9. Manual smoke: in `/admin/pages`, edit `/admin/pages`, change icon to `home`, save; re-query the row — `icon = 'home'`. Edit back to `file-text`. Add a new page with icon `shield`; confirm the row appears in the table with `shield` and the rendered icon. Then delete the new page (existing delete flow, no change).

## Risks

- **Validation drift**: if `PAGE_ICONS` adds a new key but the schema hardcodes an enum, the two fall out of sync. Mitigation: build the schema from `Object.keys(PAGE_ICONS)` at module load — type-level guarantee.
- **Server-side `icon` not enforced**: if a future server-side caller bypasses the form and writes an arbitrary string, `getPageIcon` will silently fall back to `LayoutDashboard`. The schema rejects unknown keys at the action boundary; the only way around it is hand-rolled Prisma writes. Documented as a known limitation, consistent with the existing design (the original `add_page_icon` migration accepted any string).
- **Edit form prefill bug**: if `page?.icon` is `null`, the `<Select>` shows nothing selected. Mitigation: render `placeholder="(default — LayoutDashboard)"` and treat `''` as "no icon" in the schema (maps to `null` in DB).
- **Side effects on the sidebar**: changing a row's icon changes the admin sidebar entry icon for the matching `pathPattern`. This is the **desired** behavior — it confirms the DB is now the source of truth for sidebar icons. Risk only if an admin picks a key that does not exist, which the select prevents.
- **`<Navbar>` (shared customer/staff nav)**: per earlier audits, `<Navbar>` does not render icons, so this change has no impact there.
- **`/admin` exact match in sidebar**: the `/admin` row has `icon: 'dashboard'`; editing it from `/admin/pages` will change the Dashboard sidebar entry icon. This is by design and matches how all other rows already work.

## Verification Strategy

1. `npx tsc --noEmit` exits 0.
2. `npm run lint` exits 0 on touched files.
3. `next-devtools get_errors` returns no errors after the dev server picks up the changes.
4. DB before: `SELECT pathPattern, icon FROM page ORDER BY sortOrder` shows seeded icons.
5. Manual UI flow on `/admin/pages`:
   - Existing rows display an icon + the key in the new column.
   - Edit `/admin/rbac` → switch icon → save → row and sidebar entry both reflect the new icon.
   - Edit back to original key → save → restored.
   - Add a new page with `pathPattern=/admin/_smoke_test`, `icon=shield` → row appears → delete it.
6. DB after: row count returns to baseline; no orphaned rows.

## Deviations

- **tsc baseline** — `npx tsc --noEmit` exits 2 with 11 pre-existing errors in `app/(protected)/admin/page.tsx:131`, `app/(protected)/customer/bookings/page.tsx:15`, and `lib/mock-data.ts:39/64/89/114/139/164/189/214`. Verified by stashing the 4 changed files and re-running tsc — the same 11 errors reproduce. None of the 4 touched files (`lib/schemas/page-schema.ts`, `lib/actions/rbac/page-actions.ts`, `app/(protected)/admin/pages/_components/pages-tab.tsx`, `app/(protected)/admin/pages/_components/page-form-dialog.tsx`) appear in the error list. Out of scope for this plan.
- **Submit handler uses `data.icon ?? ''`** — the plan step 4 reads "Append `fd.set('icon', data.icon)`" but the schema output for `icon` is `string | undefined` (mirroring `descriptionSchema`), so TypeScript requires the `??` fallback. Behavior is identical: when the form holds `''`, `fd.set('icon', '')`; when it holds a key, `fd.set('icon', key)`.
- **Form layout** — plan step 4 offered "2-col grid + full-width below" or "3-col grid"; implemented the 3-col grid (`displayName | icon | sortOrder`) for both Add and Edit forms to keep visual rhythm and avoid a wrapping field.