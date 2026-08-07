# Phase 2 — Implement

## Files changed

| File | Why |
|------|-----|
| `services/page-service.ts:95-100` | Swap `hasExactPermission` → `hasPermission` so `pages.*` wildcard satisfies `pages.courts`/`pages.availability` requirement; added comment explaining why exact matching breaks wildcard grants |
| `lib/schemas/court-schema.ts:1,22-32` | Add `ActionResult` import; extend `CourtFormState` union with `FORBIDDEN`/`UNAUTHORIZED`/`UNEXPECTED` discriminated branches |
| `actions/court-actions.ts:1-13` | Add `UnauthorizedError`, `ForbiddenError`, and `ActionResult` imports |
| `actions/court-actions.ts:122-128` | `addCourt`: replace generic catch with `UnauthorizedError`/`ForbiddenError`/`UNEXPECTED` discriminated branches |
| `actions/court-actions.ts:150-195` | `updateCourt`: wrap entire body in try/catch; add `UnauthorizedError`/`ForbiddenError`/`UNEXPECTED` discriminated branches; keep existing field-level error returns |
| `actions/court-actions.ts:197-218` | `deleteCourt`: add try/catch + `UnauthorizedError`/`ForbiddenError`/`UNEXPECTED` branches; update return type to discriminated union |
| `actions/availability-actions.ts:1-13` | Add `UnauthorizedError` and `ActionResult` imports |
| `actions/availability-actions.ts:53-71` | `toggleBlockedSlotAction`: change return type from `Promise<void>` to discriminated union; catch errors and map to `FORBIDDEN`/`UNAUTHORIZED`/`UNEXPECTED` instead of re-throwing |
| `app/(protected)/admin/courts/_components/add-court-form.tsx:7,24,68-95` | Add `showErrorToast` and `ActionResult` imports; narrow on `result.type` before `onSuccess?.()` to handle `FORBIDDEN`/`UNAUTHORIZED`/`UNEXPECTED` with toast |
| `app/(protected)/admin/courts/_components/edit-court-dialog.tsx:7,25,77-95` | Add `showErrorToast` and `ActionResult` imports; narrow on `result.type` before success path; add type guards for `'success' in result` and `'errors' in result` |
| `app/(protected)/admin/courts/_components/court-actions-cell.tsx:8,26,28-45` | Add `showErrorToast` and `ActionResult` imports; narrow `deleteCourt` result on `type` discriminant before checking `.success` |
| `app/(protected)/admin/availability/_components/availability-client.tsx:23,28,130-168` | Add `showErrorToast` and `ActionResult` imports; replace bare `try/catch` with per-call discriminated result handling; show toast on `FORBIDDEN`/`UNAUTHORIZED`/`UNEXPECTED`; removed unnecessary `finally` |

## Reused patterns

- `actions/booking-actions.ts:25-81` — `ActionResult` discriminated union template with `UNAUTHORIZED`/`FORBIDDEN`/`UNEXPECTED` branches
- `actions/admin-actions.ts:17-35` — `AdminDashboardFormState` discriminated union (same pattern, referenced for style consistency)
- `data/dto-helpers.ts:68-84` — `hasPermission` wildcard-aware helper (already imported in `page-service.ts`, no import change needed)
- `lib/utils/action-result.ts` — `ActionResult` enum and `BaseActionResult<T>` type (imported in court-schema, all three action files, and all four client components)
- `lib/utils/toast-utils.ts` — `showErrorToast` helper (convention: FORBIDDEN client handling uses toast, not redirect)

## Assumptions made

- `requireAuth()` inside `deleteCourt` throws `UnauthorizedError` when session is missing — confirmed from `auth-actions.ts` pattern used in other actions
- `prisma.court.update` and `prisma.court.delete` throw `ForbiddenError` when the user lacks permission (same Prisma-level behavior as other admin actions)
- The existing `{ success: true }` return from `addCourt`/`updateCourt` is kept for backward compatibility with any callers that check `.success` before checking `.type`; those callers will continue to work because the success branch has no `type` property
- `availability-client.tsx` processes deletes first then creates — the fix preserves this order to avoid partial state

## Anything skipped or unverified

- `toggleBlockedSlotAction` is called in a loop in `availability-client.tsx` — each call now awaits and checks the result; if a later slot fails, earlier slots are already written (no rollback). This matches the original behavior (original re-threw, which would also leave earlier writes committed).
- `showErrorToast` is used in client components rather than `router.push('/forbidden')` — confirmed correct per `docs/notes/server-action-client-flow.md:186`
- `updateCourt`'s field-level error returns (sport type not found, venue not found) remain as `{ errors: { sportTypeUuid: [...] } }` — they are not wrapped in `ActionResult.VALIDATION`; this keeps them consistent with the existing `CourtFormState` union which includes `{ errors: Record<string, string[]> }` directly
- `hasExactPermission` was removed from `page-service.ts` import (was only used in the one swap); previously there was concern about removing it but it was safe to clean up

## Verification results

- **TypeScript**: No errors in any changed files (`court-actions.ts`, `availability-actions.ts`, `page-service.ts`, `court-schema.ts`, `add-court-form.tsx`, `edit-court-dialog.tsx`, `court-actions-cell.tsx`, `availability-client.tsx`)
- **ESLint**: No errors in changed files. `availability-client.tsx:72` lint error (pre-existing: `setState` in `useEffect` body, unrelated to my changes) was already in the original code. `court-actions.ts` has 2 pre-existing warnings about unused `AddCourtData`/`UpdateCourtData` interfaces.
- **Build**: Fails on `lib/mock-data.ts` — pre-existing failure, zero diff from HEAD, unrelated to these changes
- **Playwright E2E**: 40 tests passed, 1 skipped (full suite including `admin-courts-crud`, `admin-availability`, `admin-navigation`, `customer-flow`, `auth-*`)
