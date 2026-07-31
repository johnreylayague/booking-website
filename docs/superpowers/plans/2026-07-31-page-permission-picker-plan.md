# Page Required Permission — Selectable List Instead of Text Input

## Objective

On `/admin/pages`, the **Required permission** field in the **Add Page** dialog and the row **Edit** dialog must stop being a free-text `<Input>` and become a searchable, resource-grouped selectable list — visually the same as the `/admin/rbac` → "Permissions for Administrator" modal.

A page still requires **exactly one** permission (or none). No database change.

## Current Behavior

`app/(protected)/admin/pages/_components/page-form-dialog.tsx:236-251` (add) and `:355-370` (edit) render a plain text input. The admin types the permission key from memory:

```tsx
// page-form-dialog.tsx:241-247
<Input
  {...field}
  value={field.value ?? ''}
  id={field.name}
  placeholder="e.g. pages.courts"
  aria-invalid={fieldState.invalid}
/>
```

No discovery, no autocomplete. A typo only surfaces after submit, as `Permission does not exist` from `lib/actions/rbac/page-actions.ts:53-57`.

The value travels as the permission **key** string. `resolvePermissionId()` (`page-actions.ts:21-30`) looks the key up and stores the surrogate FK in `page.requiredPermissionId` (`prisma/schema.prisma:393`).

### The UI being mirrored

`app/(protected)/admin/rbac/_components/shared/checkbox-assignment-list.tsx` already provides every visual element:

| Feature | Evidence |
| ------- | -------- |
| Search box | `checkbox-assignment-list.tsx:117-123` |
| "N of M selected" counter | `:125-127` |
| Grouped under a resource `Badge` | `:133-138` |
| Select all per group | `:141-149` |
| Clear per group | `:150-158` |
| Scrollable bordered list | `:129` |

`role-permissions-dialog.tsx:21-26` shows the item mapping to copy:

```tsx
const items: AssignmentItem[] = permissionsLookup.map((p) => ({
  id: p.id,
  label: `${p.resource}.${p.action}`,
  secondary: p.key,
  group: p.resource,
}));
```

## Approach

Reuse `CheckboxAssignmentList` directly, adding one additive prop: `selectionMode?: 'multiple' | 'single'`, defaulting to `'multiple'` so all four existing RBAC dialogs are untouched.

In `'single'` mode:

- picking an item **replaces** the current selection instead of adding to it
- picking the already-selected item unselects it (→ no permission gate)
- the per-group **Select all** button is hidden (meaningless for one value)
- **Clear** stays

The list is embedded **inline in the existing form**, not as a nested modal — the field itself changes, per the request.

### Why this needs no backend change

`AssignmentItem.id` is typed `number | string` (`checkbox-assignment-list.tsx:15`). Setting `id: p.key` makes the list emit permission **keys**, which is exactly what the form field, the Zod schema, and the server action already exchange today. So there is no id↔key mapping in either direction and:

- `prisma/schema.prisma` — untouched
- `lib/schemas/page-schema.ts` — untouched
- `lib/actions/rbac/page-actions.ts` — untouched
- `lib/dto/page.ts`, `lib/queries/pages.ts`, `lib/auth/page-gate.ts`, `prisma/seed.ts` — untouched

`label`/`secondary`/`group` still mirror the RBAC modal exactly, so the two lists look identical.

### Alternatives rejected

| Alternative | Why rejected |
| ----------- | ------------ |
| Multi-select + `page_permission` join table | You only need one permission. Rejected after discussion — required a 3-stage migration with a backfill |
| Switch the form to submit `requiredPermissionId` and delete `resolvePermissionId` | Cleaner backend, but expands a UI-only change into schema + action edits for no user-visible gain. Noted as out of scope |
| New single-select component under `admin/pages/_components/` | Duplicates ~180 lines of an existing component; the shared prop is additive and lower risk |
| `<Select>` dropdown (`components/ui/select`) | Already used for Route type, but gives no search and no resource grouping — would not match the RBAC modal |

## Affected Files

| File | Change |
| ---- | ------ |
| `app/(protected)/admin/rbac/_components/shared/checkbox-assignment-list.tsx` | Add optional `selectionMode` prop; `toggle` replaces selection in single mode; hide **Select all** in single mode |
| `app/(protected)/admin/pages/page.tsx` | Fetch `getPermissionsLookup()`; pass `permissionsLookup` to `PagesTab` |
| `app/(protected)/admin/pages/_components/pages-tab.tsx` | Accept + forward `permissionsLookup` to `PageFormDialog` and `PageActionsCell` |
| `app/(protected)/admin/pages/_components/page-actions-cell.tsx` | Accept + forward `permissionsLookup` |
| `app/(protected)/admin/pages/_components/page-form-dialog.tsx` | Accept `permissionsLookup`; replace both `requiredPermission` `<Input>` Controllers with `CheckboxAssignmentList` in single mode |

Five files. No migration, no server action change, no DTO change.

## Steps

- [x] 1. **Shared component.** In `checkbox-assignment-list.tsx`, add `selectionMode?: 'multiple' | 'single'` to `CheckboxAssignmentListProps` (default `'multiple'`). In `toggle` (`:89-95`), when single: if the id is already selected call `onChange([])`, else `onChange([id])`. In the group header (`:140-159`), render the **Select all** button only when mode is `'multiple'`. Leave `selectAllInGroup`/`clearAllInGroup` otherwise unchanged so the four RBAC dialogs behave identically.
- [x] 2. **Server page.** In `app/(protected)/admin/pages/page.tsx`, import `getPermissionsLookup` from `@/lib/queries/rbac` and add it to the existing `Promise.all` (or fetch alongside `getAllPages`, `:26`). Pass `permissionsLookup` into `<PagesTab>`.
- [x] 3. **Table plumbing.** In `pages-tab.tsx`, add `permissionsLookup: PermissionOption[]` to `PagesTabProps` and forward it to both `<PageFormDialog mode="add">` (`:31`) and `<PageActionsCell>` (`:81`).
- [x] 4. **Actions cell.** In `page-actions-cell.tsx`, add the same prop and forward it to `<PageFormDialog mode="edit">` (`:17`).
- [x] 5. **The field.** In `page-form-dialog.tsx`:
      - accept `permissionsLookup: PermissionOption[]` in props
      - import `CheckboxAssignmentList` + `AssignmentItem` from `@/app/(protected)/admin/rbac/_components/shared/checkbox-assignment-list` (same cross-folder pattern already used at `page-actions-cell.tsx:4`)
      - build `items` once with `useMemo`: `{ id: p.key, label: \`${p.resource}.${p.action}\`, secondary: p.key, group: p.resource }`
      - replace the add-form `<Input>` (`:236-251`) and edit-form `<Input>` (`:355-370`) with a `Field` wrapping:
        ```tsx
        <CheckboxAssignmentList
          items={permissionItems}
          selectionMode="single"
          selectedIds={field.value ? [field.value] : []}
          onChange={(next) => field.onChange(next[0] ?? '')}
          searchPlaceholder="Search permissions…"
          description="Pick one permission, or leave empty for no gate."
        />
        ```
      - drop the `grid grid-cols-2` wrappers around those two fields (`:234`, `:354`) so the list gets full dialog width
      - leave both submit handlers untouched — `fd.set('requiredPermission', …)` (`:108`, `:123`) still sends a key string
- [x] 6. **Verify** — see below.

## Risks

| Risk | Severity | Mitigation |
| ---- | -------- | ---------- |
| Changing a component shared by 4 RBAC dialogs (`role-permissions`, `group-roles`, `group-users`, `user-access`) | Medium | The prop is additive and defaults to `'multiple'`; no existing call site passes it. Step 6 manually re-checks the RBAC modal still multi-selects and still shows **Select all** |
| Permission list grows long inside an already-tall form dialog | Low | The list is `max-h-80 overflow-y-auto` (`:129`) and `DialogContent` is `max-w-2xl` (`page-form-dialog.tsx:154`) |
| `field.value` is `string \| undefined`; the list wants an array | Low | `field.value ? [field.value] : []` in, `next[0] ?? ''` out. `tsc` catches any mismatch |
| A page saved with no permission is ungated | Low | Unchanged from today (`NULL` = no gate, `page-gate.ts:91`). The description text states it in the UI |
| Existing rows whose `requiredPermissionKey` no longer exists in `auth_permission` | Low | The key simply won't match any item, so nothing is checked — visible to the admin, and saving re-validates through the untouched `resolvePermissionId` path |

## Out of Scope

Found during investigation, deliberately **not** changed:

- Submitting `requiredPermissionId` instead of the key, which would let `resolvePermissionId` (`page-actions.ts:21-30`) and its "Permission does not exist" branch be deleted.
- `addPage` (`page-actions.ts:60-75`) has no `revalidatePath('/admin/pages')`, unlike `updatePage` (`:124`) and `deletePage` (`:140`).
- `parentId` is in `pageFormSchema` (`page-schema.ts:77`) but the dialog never renders or submits it; `z.preprocess` maps `undefined → null` so it validates silently.
- The Permission column in `pages-tab.tsx:62-70` already renders a single badge correctly — no change needed.

## Verification Strategy

```bash
npx tsc --noEmit    # type check — must be clean
npm run lint        # ESLint
npm run build       # production build
```

No `prisma migrate` — this change does not touch the schema.

Manual checks (dev server already running on :3000, confirmed via `next-devtools` MCP):

1. `/admin/pages` → **Add Page**: Required permission renders a searchable, resource-grouped list with a "N of M selected" counter and **Clear** — and **no Select all**.
2. Typing in its search box filters by key and by resource.
3. Selecting a permission, then selecting a different one → only the second stays checked.
4. Clicking the checked item again → nothing checked.
5. Save with one selected → the table's Permission column shows that key as a badge.
6. Row **Edit** → the dialog opens with that permission already checked.
7. Clear it → save → column shows `—`; the route is reachable by any signed-in user.
8. Re-select it → save → sign in as a user lacking it → redirected to `/forbidden` and the page disappears from the sidebar.
9. **Regression:** `/admin/rbac` → role key icon → "Permissions for …" still multi-selects, still shows **Select all** and **Clear**, and saving still works.
10. `mcp__next-devtools__nextjs_call` → `get_errors` returns clean.

## Deviations

Implementation matched the plan. Three notes, none of which changed the approach:

- **Step 2 — no `Promise.all` to join.** The plan said "add it to the existing `Promise.all`", but that `Promise.all` (`page.tsx:18-22`) holds the three `can()` capability checks and runs *before* `getAllPages`. Added `getPermissionsLookup` as a separate `await withErrorHandling(...)` next to `getAllPages` instead, matching the existing style rather than restructuring the capability block.

- **Step 5 — `Input` import retained.** `page-form-dialog.tsx` still imports `Input`; it is used by five other fields (path pattern, display name, sort order). Only the two `requiredPermission` usages were replaced. No unused import — confirmed by ESLint reporting zero issues in the file.

- **Verification — `npm run build` fails, pre-existing and unrelated.** The build errors in `app/(protected)/customer/bookings/page.tsx` with `the chunking context (unknown) does not support external modules (request: node:module)`. Confirmed pre-existing by stashing all five changed files and re-running the build: it fails identically. Not introduced by this change and out of scope.

### Verification results

| Check | Result |
| ----- | ------ |
| `npx tsc --noEmit` | **10 errors before, 10 after** — byte-identical baseline. Zero errors in the five changed files (`grep` on `checkbox-assignment-list` / `admin/pages` returns nothing). Pre-existing errors live in `lib/mock-data.ts`, `customer/bookings/page.tsx`, `admin/page.tsx` |
| `npm run lint` | 32 pre-existing problems repo-wide (16 errors, 16 warnings); **zero in the five changed files** |
| `npm run build` | Fails on `customer/bookings/page.tsx` — **proven pre-existing** via stashed baseline build |
| `next-devtools` `get_errors` | No build errors. Runtime errors are Prisma `pool timeout` (`limit=5`, `active=0 idle=0`) raised in `app/layout.tsx:37` (RootLayout) — before any changed code executes, and also present on `/customer/profile`, which this change never touches. Caused by running two full production builds against the database while the dev server was live. MySQL MCP `test_connection` returns healthy at 0ms. Clears on dev-server restart |

Manual browser checks (verification items 1-9) remain **outstanding** — they are visual and belong to the user.
