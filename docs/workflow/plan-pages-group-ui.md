# Plan: Add Page-to-Group Assignment UI + Remove routeType

## Context

- Pages in the admin sidebar come from `auth_group_page` join table — but there's **no UI** to manage these assignments.
- The `routeType` field (`UI` | `API`) on Page is dead weight — sidebar never uses it, API routes don't branch on it, and the path pattern handles routing already.
- Existing `CheckboxAssignmentList` + `AssignmentDialog` pattern in `admin/rbac/` is the reference implementation.

---

## DELETE `routeType`

### 1. Schema
- `prisma/schema.prisma` — remove `routeType PageRouteType @default(UI)` from Page model
- `prisma/schema.prisma` — remove `enum PageRouteType { UI API }`

### 2. Types
- `types/page.ts` — remove `PageRouteTypeDTO`, remove `routeType` from `PageDTO`, remove `routeType` from `PageNavDTO`

### 3. Data layer
- `data/page-dto.ts`
  - Remove `routeType` from all `select` objects in: `findAllActivePages`, `findActivePagesByPrefix`, `findActivePagesByPermissionKeyPrefix`, `findAllPages`, `findPagesPaginated`, `findPageById`, `findActivePageByPath`
  - Remove `routeType` from `CreatePageInput` and `UpdatePageInput` interfaces
  - Remove `routeType` from `createPageRecord` and `updatePageRecord` function params

### 4. Services
- `services/page-service.ts` — remove `routeType` from `getSidebarPagesForUser` Prisma select and `PageNavDTO` mapping

### 5. Admin page service
- `services/admin-page-service.ts` — remove `routeType` param from `createPageForAdmin` and `updatePageForAdmin`

### 6. Server actions
- `actions/page-actions.ts` — remove `routeType` from `addPage` and `updatePage` (FormData read + service calls)

### 7. Zod schemas
- `app/(protected)/admin/pages/_schemas/page-schema.ts`
  - Remove `routeTypeSchema`
  - Remove `routeType` from `pageFormSchema` and `pageUpdateSchema`

### 8. Admin UI
- `app/(protected)/admin/pages/_components/pages-tab.tsx` — remove routeType Badge column
- `app/(protected)/admin/pages/_components/page-form-dialog.tsx` — remove `routeType` Controller (both add and edit forms)

### 9. Seed data
- `prisma/seed.ts` — remove all `routeType: 'UI'` from seeded page objects

---

## ADD Page-to-Group Assignment UI

### 1. Add `groupIds` to PageDTO
- `types/page.ts` — add `groupIds: number[]` to `PageDTO`
- `data/page-dto.ts` — update `findPageById`, `findAllPages`, `findPagesPaginated` to include a `groupIds` field read from `GroupPage` join

### 2. New server action
- `actions/page-actions.ts` — add `assignPageToGroups(pageId: number, groupIds: number[])`
  - Delete all existing `GroupPage` entries for `pageId`
  - Insert new `GroupPage` entries for each `groupId`

### 3. New "Manage Groups" button
- `app/(protected)/admin/pages/_components/page-actions-cell.tsx`
  - Add a "Groups" button/icon that opens the assignment dialog
  - Pass page ID to the dialog

### 4. Assignment dialog (copy existing pattern)
- Create `app/(protected)/admin/pages/_components/page-groups-dialog.tsx`
  - Use `AssignmentDialog` + `CheckboxAssignmentList` from `admin/rbac/_components/shared/`
  - Props: `pageId`, `pageName`, `currentGroupIds`
  - Fetch all groups, pre-check `currentGroupIds`
  - On save: call `assignPageToGroups()`

### 5. Wire dialog into pages tab
- `app/(protected)/admin/pages/_components/pages-tab.tsx`
  - Import and render `PageGroupsDialog`
  - Manage dialog open state per row

### 6. Prisma generate
- Run `npx prisma generate` after schema changes
