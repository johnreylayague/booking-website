# Phase 1 — Explore

## Verified facts (with file:line)

- `hasExactPermission` at `services/page-service.ts:98` — plain `includes()` call, no wildcard expansion
- `ForbiddenError` thrown at `services/page-service.ts:99` when `hasExactPermission` returns false
- `NoMatchingPageError` thrown at `services/page-service.ts:86` when page not found
- `hasPermission` (wildcard-aware) at `data/dto-helpers.ts:68-84` — splits on `.` and checks each prefix `prefix.*` wildcard
- `hasExactPermission` (no wildcard) at `data/dto-helpers.ts:96-101` — pure `includes()`, no prefix walking
- `/admin/courts` page row requires `pages.courts` key: `prisma/seed.ts:158`
- `/admin/availability` page row requires `pages.availability` key: `prisma/seed.ts:160`
- Admin role grants `pages.*` wildcard: `lib/auth/permissions-seed.ts:164`
- `denyRedirect = FORBIDDEN_PATH` on `ForbiddenError`/`NoMatchingPageError`: `app/(protected)/layout.tsx:51-55`
- `redirect(denyRedirect)` called after try/catch: `app/(protected)/layout.tsx:61-62`
- `FORBIDDEN_PATH = '/forbidden'`: `constants/routes.ts:23`
- `addCourt`, `updateCourt`, `deleteCourt` all call `revalidatePath('/admin/courts')` with plain catch-all `catch` block returning `{ errors: { form: [...] } }` — no discriminated FORBIDDEN/UNAUTHORIZED branch: `actions/court-actions.ts:119, 187, 200`
- `toggleBlockedSlotAction` has try/catch that re-throws: `actions/availability-actions.ts:60-69` — no discriminated return
- `bookCourt` uses discriminated `ActionResult` union with `UNAUTHORIZED`/`FORBIDDEN`/`UNEXPECTED`/`VALIDATION`/`SUCCESS` branches: `actions/booking-actions.ts:25-81`
- `getAdminDashboardDataAction` uses same discriminated pattern: `actions/admin-actions.ts:17-35`
- `add-court-form.tsx:67-88` — `onSubmit` narrows only on `result?.errors` and `result?.success`; no FORBIDDEN handling
- `edit-court-dialog.tsx:76-86` — same pattern, only checks `.success` and `.errors.form`
- `court-actions-cell.tsx:29-33` — `handleDelete` narrows only on `result?.success`
- `availability-client.tsx:128-147` — `handleSaveChanges` uses bare `try/catch` around `toggleBlockedSlotAction` calls; catches error as plain `Error` (network-level only); no discriminated result handling
- Error classes: `UnauthorizedError` (`lib/errors.ts:30-35`), `ForbiddenError` (`lib/errors.ts:41-46`), `NoMatchingPageError` (`lib/errors.ts:52-57`)
- Convention text at `docs/notes/server-action-client-flow.md:185-186`: `forbidden` row says `showErrorToast(message)` only — do not auto-redirect
- Handoff folder `docs/tracker/handoff/fix-task-2-forbidden-redirect/` does not exist yet

## Files to change

| File | Change |
|------|--------|
| `services/page-service.ts:98` | Replace `hasExactPermission` with `hasPermission` so `pages.*` wildcard satisfies `pages.courts`/`pages.availability` requirement |
| `actions/court-actions.ts:43-203` | Wrap body in try/catch; catch `UnauthorizedError`/`ForbiddenError` and return discriminated `{ type: ActionResult.FORBIDDEN, message }` / `{ type: ActionResult.UNAUTHORIZED, message }`; keep `revalidatePath` in success path |
| `actions/availability-actions.ts:53-69` | Change return type to `{ type: ActionResult.SUCCESS } \| { type: ActionResult.FORBIDDEN, message } \| { type: ActionResult.UNAUTHORIZED, message }`; catch errors and return discriminated results instead of re-throwing |
| `app/(protected)/admin/courts/_components/add-court-form.tsx:67-88` | Add `result?.type === ActionResult.FORBIDDEN` branch calling `showErrorToast(result.message)` |
| `app/(protected)/admin/courts/_components/edit-court-dialog.tsx:76-86` | Same — narrow on `result?.type === ActionResult.FORBIDDEN` |
| `app/(protected)/admin/availability/_components/availability-client.tsx:128-147` | Replace bare `try/catch` with result-of `toggleBlockedSlotAction` discriminated narrowing; handle FORBIDDEN with `showErrorToast` |

## Patterns to reuse (with file:line)

- Discriminated-union `ActionResult` template: `actions/booking-actions.ts:25-81`
- Secondary reference: `actions/admin-actions.ts:17-35`
- Wildcard-aware helper: `data/dto-helpers.ts:68-84`
- Convention text: `docs/notes/server-action-client-flow.md:186`

## End-to-end flow after fix

```
[User clicks Save / Add Court]
  └─ startTransition(async () => {
       const result = await addCourt(formData)
       if (result.type === ActionResult.SUCCESS) {
         showFormSuccess(); onOpenChange(false)
       } else if (result.type === ActionResult.VALIDATION) {
         showFormError(result.message); setError per field
       } else if (result.type === ActionResult.FORBIDDEN) {
         showErrorToast(result.message)   // ← NO redirect
       } else if (result.type === ActionResult.UNAUTHORIZED) {
         openLoginDialog()
       }
     })
```

```
[Layout checks requirePageAccess('/admin/courts')]
  └─ user = await getSessionUserDTO()         ← session valid
       page = await findActivePageByPath(...) ← finds row
       perms = await getUserPermissions(...)  ← ['pages.*', ...]
       hasPermission(perms, 'pages.courts')  ← TRUE (wildcard prefix walk)
  └─ Returns { page, user }  ← no throw
       [Page renders, form submits to action]
            action re-throwing ForbiddenError?  ← now caught, returns discriminated result
            client shows toast, no redirect
```

## Root cause

`services/page-service.ts:98` calls `hasExactPermission(perms, key)` which does `userPerms.includes(needed)`. The admin has `pages.*` but the page row requires `pages.courts` — the string `pages.*` does not literally include `pages.courts`, so the check fails and `ForbiddenError` is thrown. The layout catches it and redirects to `/forbidden`.

The secondary bug is that `court-actions.ts` and `availability-actions.ts` don't return discriminated results with FORBIDDEN/UNAUTHORIZED variants, so even if the layout check were fixed, the client has no way to distinguish a permission error from a validation error or network failure.

## Assumptions

- Fixing the layout-level `hasExactPermission` → `hasPermission` swap is sufficient to stop the `/forbidden` redirect on page load for admins
- The `CourtFormState` and availability action return types need to be extended with `ActionResult` discriminated union types; existing `{ success: true }` / `{ errors: ... }` flat shapes are insufficient for FORBIDDEN/UNAUTHORIZED branches
- `ActionResult` enum is imported from the same module used in `booking-actions.ts` — need to confirm module path
- `showErrorToast` from `@/lib/utils/toast-utils` is the correct toast utility to use for the FORBIDDEN client-side handling

## Anything unverified

- `ActionResult` enum definition location — confirmed usage in `actions/booking-actions.ts` but enum definition not yet located
- Whether `CourtFormState` is currently a union type or flat object — needs confirming to plan migration
- `toggleBlockedSlotAction` return type was `Promise<void>` in source; needs confirming whether a new return type is needed or if it can remain void with thrown errors
- `app/(protected)/admin/courts/_components/add-court-form.tsx` at line 88 calls `onSuccess?.()` on any non-error result (including a hypothetical FORBIDDEN return) — this would close the dialog on forbidden. The fix must add FORBIDDEN narrowing before `onSuccess?.()`.
