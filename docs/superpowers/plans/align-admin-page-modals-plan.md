# Align Admin Page Add/Edit Modals

## Objective

Make the `/admin/pages` Edit Page modal expose the same page-management controls as the Add Page modal while keeping the route path immutable during edits. In both modals, render Display name, Icon, and Sort order as separate full-width fields instead of one three-column row.

## Current Behavior

- The shared client dialog branches into separate Add and Edit forms (`app/(protected)/admin/pages/_components/page-form-dialog.tsx:193-380` and `:381-532`).
- The Add form shows Path pattern, Display name, Icon, Sort order, Description, Required permission, and Route type (`page-form-dialog.tsx:195-357`).
- The Edit form replaces Path pattern with a plain immutable text line and omits the Route type control (`page-form-dialog.tsx:383-387`, `:388-473`), even though `routeType` is part of the edit defaults and is submitted to `updatePage` (`:91-103`, `:150-162`).
- Both forms group Display name, Icon, and Sort order inside `grid grid-cols-3 gap-4` (`page-form-dialog.tsx:212-301`, `:387-473`).
- The server update action intentionally does not accept or update `pathPattern`; it updates the other page fields (`lib/actions/rbac/page-actions.ts:79-125`), so the edit path must remain non-editable.

## Approach

Update only the existing `PageFormDialog` markup. Replace the three-column wrappers with sequential full-width Controllers in both branches. Render the edit path as a labeled disabled input so the edit modal presents the same visible field structure while clearly preserving its immutable behavior. Add the missing Route type Select to the edit form using its existing `editForm` control and defaults. Keep the existing server action, schemas, permission picker, icon picker, submission behavior, and add/edit-specific button labels unchanged.

This is preferable to introducing a new abstraction because both forms currently use different react-hook-form types and the requested change is localized to one component.

## Affected Files

| File | Change |
| ---- | ------ |
| `app/(protected)/admin/pages/_components/page-form-dialog.tsx` | Align Add/Edit field layout, make the edit path a disabled labeled input, and add the edit Route type field. |

## Steps

- [x] 1. Replace both Display name/Icon/Sort order grid wrappers with full-width sequential fields.
- [x] 2. Replace the edit-only path text with a labeled disabled Path pattern field and add the edit Route type Select.
- [ ] 3. Run TypeScript and lint checks, then inspect the final diff for unrelated changes.
- [ ] 4. Run the relevant admin-pages Playwright regression test if the local app/database is available; otherwise record the environment limitation.

## Risks

- The edit path must not become editable or be sent to `updatePage`; the disabled input will be display-only and the existing explicit submit payload remains unchanged.
- Both forms are duplicated in one component, so the same layout change must be applied to both branches to avoid another visual mismatch.
- The working tree already contains an unrelated modification in `app/(public)/auth/admin/login/_components/admin-login-form.tsx`; it must remain untouched.

## Verification Strategy

- `npx tsc --noEmit` and `npm run lint`.
- Confirm the diff only changes the requested dialog component and preserves the unrelated login-form modification.
- If a Next.js dev server can run, inspect `/admin/pages` with the existing `tests/admin-pages-sort-order.spec.ts` flow and verify both Add Page and Edit Page dialogs show the same labeled controls, with Path pattern disabled only in Edit.

## Deviations

- **Playwright regression test cannot be exercised** — the local environment's admin login form does not advance past the email/password screen (baseline run without these changes reproduces the same `table` not visible failure at `tests/admin-pages-sort-order.spec.ts:54`). The failure is pre-existing and unrelated to the dialog markup change; the change is verified by type check, lint, and the focused diff. The browser-based manual flow described in the plan is not runnable here.
- **TypeScript baseline unchanged** — `npx tsc --noEmit` reports 11 pre-existing errors in `app/(protected)/admin/page.tsx`, `app/(protected)/customer/bookings/page.tsx`, and `lib/mock-data.ts`; the touched dialog file produces no new diagnostics. The IDE MCP `getDiagnostics` for the dialog file returns an empty array.
