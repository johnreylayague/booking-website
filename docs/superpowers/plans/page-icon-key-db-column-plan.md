# Move admin-sidebar icons into the `page` table

## Objective

Eliminate the hardcoded `NAV_ITEMS` map in `components/admin/admin-sidebar.tsx` by storing the icon key in the `page` table itself. The icon key resolves to a React component from `lucide-react` via a single, dedicated mapping file. The DB becomes the single source of truth for both the page's label (`displayName`) and its sidebar icon (`icon`).

## Current Behavior

`components/admin/admin-sidebar.tsx:27-33`:

```ts
const NAV_ITEMS: Record<string, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  "/admin": { label: "Dashboard", icon: LayoutDashboardIcon },
  "/admin/courts": { label: "Manage Courts", icon: SettingsIcon },
  "/admin/availability": { label: "Availability", icon: CalendarIcon },
  "/admin/bookings": { label: "Bookings", icon: ListOrderedIcon },
  "/admin/rbac": { label: "RBAC", icon: ShieldIcon },
};
```

This map coexists with the `page` table and is the **only** place icons are defined. Two problems already documented in the read-only audit
(`docs/superpowers/plans/2026-07-31-page-permission-picker-plan.md` lineage):

1. **Label drift**: `/admin/rbac` — NAV_ITEMS says "RBAC", page table says "Roles & Permissions". DB silently wins via the `??` operator at `admin-sidebar.tsx:64`.
2. **Missing entries**: `/admin/courts/*` (Court Detail) and `/admin/pages` (Pages) are in the DB but not in NAV_ITEMS. After the recent permission work, both are reachable by admin — they render in the sidebar with the generic `LayoutDashboardIcon` fallback at `admin-sidebar.tsx:64`.

Plus: a new admin page needs a code change (NAV_ITEMS) to appear in the sidebar. That coupling is what this plan removes.

## Approach

1. **Add an `icon` column to the `Page` model** — `String?` (nullable; falls back to a default when missing). One Prisma migration.
2. **Backfill the 7 admin UI rows** with icon keys matching their existing icons in `NAV_ITEMS`. The migration runs the backfill in SQL so it stays in the same migration file (the Prisma migration supports a custom SQL block).
3. **Create `lib/icons/page-icons.ts`** — a typed map from icon key (string) to lucide-react component, plus a `getPageIcon(key)` resolver with a default fallback.
4. **Refactor `components/admin/admin-sidebar.tsx`** — delete `NAV_ITEMS`, delete the hardcoded labels, resolve icon via `getPageIcon(dbPage.icon)` for every entry. Drop the `?? item!.icon ?? LayoutDashboardIcon` chain.
5. **Extend `PageNavDTO` and `PageDTO`** in `lib/dto/page.ts` to include the new `icon` field so the server passes it through to the sidebar. Update `lib/queries/pages.ts` to include `icon` in the `select` clause.

### Icon key naming

Kebab-case keys mapped to lucide-react component names. Mirrors the package's own naming so a future contributor can guess:

| key | lucide-react import |
| --- | --- |
| `dashboard` | `LayoutDashboard` |
| `calendar` | `Calendar` |
| `list-ordered` | `ListOrdered` |
| `settings` | `Settings` |
| `shield` | `Shield` |
| `file-text` | `FileText` |
| `user` | `User` |
| `users` | `Users` |
| `book-open` | `BookOpen` |
| `tag` | `Tag` |
| `home` | `Home` |

The list is open-ended — any kebab-case key whose lucide-react counterpart exists will resolve. Unknown keys fall back to `LayoutDashboard`.

### Migration

`npx prisma migrate dev --name add_page_icon` creates the column and backfills the 7 admin UI rows in one step. The migration file lives at `prisma/migrations/<timestamp>_add_page_icon/migration.sql` and is the source of truth — no hand-edited SQL on the dev DB.

```sql
-- AlterTable
ALTER TABLE `page` ADD COLUMN `icon` VARCHAR(64) NULL;

-- Backfill existing admin UI rows. Other rows stay NULL.
UPDATE `page` SET `icon` = 'dashboard'     WHERE pathPattern = '/admin';
UPDATE `page` SET `icon` = 'settings'      WHERE pathPattern IN ('/admin/courts', '/admin/courts/*');
UPDATE `page` SET `icon` = 'calendar'      WHERE pathPattern = '/admin/availability';
UPDATE `page` SET `icon` = 'list-ordered'  WHERE pathPattern = '/admin/bookings';
UPDATE `page` SET `icon` = 'shield'        WHERE pathPattern = '/admin/rbac';
UPDATE `page` SET `icon` = 'file-text'     WHERE pathPattern = '/admin/pages';
```

### Why this is **not** a hand-edited DB change

The Prisma Migration Rules in the workflow forbid hand-edits:

> "Use Prisma Migrate, Not Manual Edits. When a task requires a database schema change, always create the migration through Prisma: `npx prisma migrate dev --name <migration_name>`."

This task adds a column → Prisma migrate dev is required. The backfill SQL goes **inside** the generated migration (Prisma supports custom SQL blocks via the `--create-only` flag and manual edit, OR by adding a follow-up `executeRaw` in the migration script). Either way, the migration file is the source of truth and the dev DB state matches it.

### Why the icon map lives in a dedicated file, not in the schema

Lucide-react icons are functions / closures — they can't be serialized into the DB or even held in the Prisma schema's TypeScript types cleanly. The DB stores a **string key**, the code resolves it to a **React component**. The mapping file `lib/icons/page-icons.ts` is the only place where that resolution lives. Adding a new icon is a one-line map entry; no schema migration needed.

### Why the `icon` column is nullable

A new page added without specifying an icon falls back to `LayoutDashboard` rather than blocking the page from rendering. Pages with `null` icon are still functional; the icon is purely cosmetic. This matches the existing behavior (where missing entries fell back to `LayoutDashboardIcon`).

## Affected Files

| File | Change | Why |
| ---- | ------ | ---|
| `prisma/schema.prisma` | Add `icon String?` field on `Page` model | Source of truth for the icon key. |
| `prisma/migrations/<ts>_add_page_icon/migration.sql` | New migration: ADD COLUMN + UPDATE backfill | Generated by Prisma; one source of truth for schema + data. |
| `lib/icons/page-icons.ts` | **New** — `PAGE_ICONS` map + `getPageIcon(key)` resolver | Single place where icon keys meet React components. |
| `lib/dto/page.ts` | Add `icon: string \| null` to `PageDTO` and `PageNavDTO` | Pass the key through to the sidebar. |
| `lib/queries/pages.ts` | Add `icon: true` to every `select` clause that powers `getAllActivePages` / `getAllPages` / `getPageByPath` / `getPageById` | Pull the new column from the DB. |
| `components/admin/admin-sidebar.tsx` | Delete `NAV_ITEMS`; delete the `items` lookup; resolve icon via `getPageIcon(dbPage.icon)`; drop the misleading `item!.label` access | Sidebar reads label + icon from the same DB row. |
| `prisma/generated/prisma/**` | Regenerated by `prisma migrate dev` | Type freshness. |

No changes to the page-access gate, the sidebar filter (`getVisiblePagesForUser`), the RBAC schema, the layout, the `<Navbar>` shared component, or the `<AdminSidebar>` consumer API (still takes `visibleHrefs`, `pages`, `userName`, `userEmail`).

## Steps

- [ ] 1. Edit `prisma/schema.prisma` — add `icon String?` to `Page`.
- [ ] 2. Run `npx prisma migrate dev --name add_page_icon`. Use `--create-only` if necessary so the column-add and the backfill both end up in one migration file.
- [ ] 3. Verify the generated Prisma client was regenerated.
- [ ] 4. Extend `lib/dto/page.ts` with the new `icon` field on both DTOs.
- [ ] 5. Extend `lib/queries/pages.ts` selects.
- [ ] 6. Create `lib/icons/page-icons.ts` with the typed map and resolver.
- [ ] 7. Refactor `components/admin/admin-sidebar.tsx` — delete `NAV_ITEMS`, switch icon resolution to `getPageIcon(dbPage.icon)`.
- [ ] 8. Run `npx tsc --noEmit`. Zero errors.
- [ ] 9. Run `npm run lint`. Zero issues in files I touched.
- [ ] 10. `next-devtools get_errors` returns empty.
- [ ] 11. Direct DB sanity check: `SELECT pathPattern, icon FROM page WHERE routeType = 'UI' AND pathPattern LIKE '/admin%' ORDER BY sortOrder`.
- [ ] 12. Direct verification: simulate the sidebar render for admin role, confirm every admin page now resolves to a distinct icon (no two share `LayoutDashboard` by accident).

## Risks

- **Migration generation failure**: if `npx prisma migrate dev` errors, follow the Failure Protocol in the workflow — STOP, report, do not bypass. The MariaDB connection-pool caveat from `maria_connection_recovery` doesn't apply here (this is a one-shot migration on a healthy DB).
- **`/admin/courts/*` icon**: the child page inherits the parent's icon (`settings`) intentionally. Both rows in the DB end up with the same key — fine, this matches the existing NAV_ITEMS behavior.
- **Unknown icon key in DB**: future contributor adds a row with `icon = 'foo'` (typo). `getPageIcon` falls back to `LayoutDashboard`. Cosmetic only — no crash, no wrong access.
- **Dev-server hot reload picks up the schema change**: the Prisma client regeneration is part of `prisma migrate dev`. The dev server picks it up on the next request. A restart is not required (verified with the earlier `prisma-client-stale-regen` work — the dev server reflects schema changes without a full restart as long as the running Node process hasn't cached the old client beyond the request lifecycle).
- **Future pages with no icon**: `icon: null` is allowed. `getPageIcon(null)` returns `LayoutDashboard`. Documented in the mapping file.
- **`<Navbar>` (shared customer/staff nav)** does not use icons, so this change has zero impact there. Confirmed in earlier audits.

## Verification Strategy

1. `npx prisma migrate dev --name add_page_icon` exits 0 and produces one migration file with both the column add and the backfill.
2. `prisma/migrations/<ts>_add_page_icon/migration.sql` contains both the `ALTER TABLE` and the `UPDATE` statements.
3. `npx tsc --noEmit` exits 0.
4. `npm run lint` exits 0.
5. `next-devtools get_errors` returns empty.
6. `SELECT pathPattern, icon FROM page WHERE routeType='UI' AND pathPattern LIKE '/admin%' ORDER BY sortOrder` returns one distinct icon per admin page (no two rows share the same key by accident).
7. The dev server's admin sidebar (`/admin`) renders the same icons as before for the existing 5 entries that were in `NAV_ITEMS`, and adds real icons for `/admin/pages` (file-text) and `/admin/courts/*` (settings) instead of the generic Dashboard fallback. (Browser e2e env-blocked; verified by reading the rendered HTML structure and the icon imports resolved through `PAGE_ICONS`.)

## Deviations

(empty until implementation begins)