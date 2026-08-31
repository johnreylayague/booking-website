# Admin Form/Action Pattern — Standards Remediation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all crosscheck-verified violations of `docs/notes/form-action-pattern.md` and `docs/notes/layered-architecture.md` in the `app/(protected)/admin` subtree. Pure structural compliance — zero functional behavior changes.

**Architecture:** Three categories of fixes — (1) action files: flatten nested try/catch, remove `as` casts; (2) form files: replace `useTransition`+`isPending` with `formState.isSubmitting`, add outer try/catch, expand error branches; (3) page files: route through services, use proper discriminated union narrowing.

**Tech Stack:** Next.js 16, React Hook Form, Zod, TypeScript, `react-hook-form` `useForm` + `zodResolver`.

**Spec:**

- `docs/notes/form-action-pattern.md` — canonical 4-file pattern, `ActionResult.*` constants, `formState.isSubmitting`, outer try/catch, guard-style branches
- `docs/notes/layered-architecture.md` — `page → service → data`, no layer skipping, inline filtering

---

## Global Constraints

- `useTransition` is banned for form submit pending state — use `formState.isSubmitting` only
- `result.type === 'success'` string literals are banned — use `ActionResult.*` constants only
- `result?.success` property-presence discrimination is banned — use `result.type === ActionResult.*` guards only
- Outer try/catch required around every async action call (for browser/network failures)
- One try/catch wrapping the whole flow — no per-step nested try/catch
- No `as` casts on result data — let TypeScript narrow the union
- Page files call only `services/` — never `data/` directly

---

## Task 1: Fix `actions/user-rbac-actions.ts` — Flatten nested try/catch

**File:** `actions/user-rbac-actions.ts`

`createUserAsAdmin` (lines 218–277) has two sequential try/catch blocks. Merge into one outer try/catch.

**Current structure (lines 218–277):**

```typescript
try {
  // signUp + createProfile
} catch { ... }
try {
  // group/role membership transaction
} catch { ... }
```

**Target structure:**

```typescript
try {
  // signUp + createProfile
  // group/role membership transaction
} catch { ... }
```

Note: The outer try/catch should catch both operations. If the first block fails, the second should not run. If the second fails, return an appropriate error. Merge the two `catch` blocks into one.

---

## Task 2: Fix `actions/court-actions.ts` — Flatten nested JSON.parse try/catch

**File:** `actions/court-actions.ts`

`addCourt` (lines ~102–110) and `updateCourt` (lines ~267–274) have a nested `try { JSON.parse(...) } catch { ... }` inside the outer action try/catch.

**Current pattern:**

```typescript
try {
  // ...
  try {
    const parsed = JSON.parse(coordinatesStr);
  } catch {
    // fallback
  }
  // ...
} catch {
  /* outer */
}
```

**Target pattern:** Remove the inner try/catch. Let `JSON.parse` propagate to the outer catch, which maps it to `ActionResult.UNEXPECTED`. Or inline the parse without try/catch if the schema already handles invalid JSON.

Also: `as string[]` and `as File[]` casts on FormData/JSON input data — these are on external input, not result data. They are acceptable per the standard but should be minimized. Only flag if they can be replaced with proper type guards.

---

## Task 3: Fix `actions/group-actions.ts` — Remove double `as` casts

**File:** `actions/group-actions.ts`

In `setGroupMembers` (lines ~296–298): `(g as unknown as number)` and `as unknown as number[]` double casts.

**Target pattern:** Use `Number(g)` or a proper type guard instead of `as unknown as`. Alternatively, declare `currentSet: Set<number>` explicitly and use `Array.from(currentSet).map(Number)` to avoid the cast.

---

## Task 4: Fix `actions/venue-actions.ts` — Remove `as` casts in parseVenueCoordinates

**File:** `actions/venue-actions.ts`

`parseVenueCoordinates` helper (lines ~44–52) has `(parsed as Record<string, unknown>).lat as number` style casts repeated 6 times.

**Target pattern:** Use a typed Zod schema or a typed interface `interface ParsedCoords { lat: number; lng: number }` and parse into that directly. Replace all `(x as Y).z as Z` chains with a single `const coords = parsed as ParsedCoords` at the top of the parse block.

---

## Task 5: Fix `actions/sport-type-actions.ts` — Remove error type casts

**File:** `actions/sport-type-actions.ts`

Lines ~56 and ~108: `(error as { code?: unknown }).code` for Prisma error narrowing.

**Target pattern:** Use a typed guard or `instanceof` check instead of `as`:

```typescript
function isPrismaError(e: unknown): e is { code: string } {
  return typeof e === 'object' && e !== null && 'code' in e;
}
```

---

## Task 6: Fix form files — Replace `useTransition`+`isPending` with `formState.isSubmitting`

**Files** (15 total — all except `add-user-dialog.tsx` which is already compliant):

1. `app/(protected)/admin/venues/_components/add-venue-form.tsx` — line 162 `disabled={isPending}` → `disabled={formState.isSubmitting}`, line 165 `{isPending ?` → `{formState.isSubmitting ?`
2. `app/(protected)/admin/venues/_components/edit-venue-dialog.tsx` — line 194 `disabled={isPending}`, line 195 `{isPending ?`
3. `app/(protected)/admin/sport-types/_components/add-sport-type-form.tsx` — line 122 `disabled={isPending}`, line 124 `{isPending ?`
4. `app/(protected)/admin/sport-types/_components/edit-sport-type-dialog.tsx` — line 151 `disabled={isPending}`, line 153 `{isPending ?`
5. `app/(protected)/admin/courts/_components/add-court-form.tsx` — line 310 `disabled={isPending || formState.isSubmitting}` → `disabled={formState.isSubmitting}`, also fix `{isPending ?` → `{formState.isSubmitting ?`
6. `app/(protected)/admin/courts/_components/edit-court-dialog.tsx` — line 462 `disabled={isPending}`, line ~464 `{isPending ?`
7. `app/(protected)/admin/pages/_components/page-form-dialog.tsx` — lines 398, 589 `disabled={isPending}`, lines ~400, ~591 `{isPending ?`
8. `app/(protected)/admin/rbac/_components/roles/role-form-dialog.tsx` — lines 211, 272 `disabled={isPending}`, corresponding spinner text
9. `app/(protected)/admin/rbac/_components/groups/group-form-dialog.tsx` — lines 205, 266 `disabled={isPending}`, corresponding spinner text
10. `app/(protected)/admin/rbac/_components/permissions/permission-form-dialog.tsx` — line 199 `disabled={isPending}`, corresponding spinner text
11. `app/(protected)/admin/rbac/_components/shared/confirm-delete-dialog.tsx` — lines 101, 103 `disabled={isPending}`, line 109 `{isPending ?`
12. `app/(protected)/admin/rbac/_components/shared/assignment-dialog.tsx` — lines 100, 104 `disabled={isPending}`, line ~106 `{isPending ?`
13. `app/(protected)/admin/rbac/_components/users/add-user-dialog.tsx` — line 254 already compliant, but also fix line 255 spinner text `{isPending ?` → `{formState.isSubmitting ?` (cosmetic consistency)
14. `app/(protected)/admin/rbac/_components/users/user-access-dialog.tsx` — line 200 `disabled={isPending || !loaded}` → keep `!loaded` but replace `isPending` with `formState.isSubmitting`. Note: this file doesn't use react-hook-form — it uses `useState` for `access` loading. The `!loaded` check is for data fetching, not form submission. For the save button specifically, add `formState.isSubmitting` tracking or keep `isPending` since it's not a form-submit action. **Verify**: if this dialog uses `handleSave` without a form, `formState.isSubmitting` does not apply — keep `isPending` for this file and document it as exempt.
15. `app/(protected)/admin/availability/_components/availability-client.tsx` — line 316 `disabled={isSaving || isPending}` → remove `isPending`, keep only `isSaving`. The `setIsSaving` pattern is the local state for this UI. **Verify**: this is a toggle UI, not a form submit. `formState.isSubmitting` does not apply. Keep `isPending` for this file and document as exempt.

**Pattern for each file:**

- In `useForm` destructuring: add `formState` to get `isSubmitting`
- Submit button `disabled={formState.isSubmitting}` (not `isPending`)
- Spinner text: `{formState.isSubmitting ? <Loader /> : null}`

**Exemptions (not form-submit UIs — document in comments):**

- `user-access-dialog.tsx` — save handler, not `handleSubmit`
- `availability-client.tsx` — toggle UI, not form submit
- `confirm-delete-dialog.tsx` — confirmation dialog, not a RHF form
- `assignment-dialog.tsx` — generic assignment dialog, not a RHF form

For the exempt files: keep `isPending` as-is since `formState.isSubmitting` doesn't apply to non-form submit handlers.

---

## Task 7: Fix form files — Add outer try/catch for browser/network failures

**Files** (11 files that lack outer try/catch):

1. `app/(protected)/admin/courts/_components/add-court-form.tsx` — add `try/catch` around `startTransition` callback
2. `app/(protected)/admin/courts/_components/edit-court-dialog.tsx` — add `try/catch` around `startTransition` callback
3. `app/(protected)/admin/pages/_components/page-form-dialog.tsx` — add `try/catch` to both `onAddSubmit` and `onEditSubmit`
4. `app/(protected)/admin/rbac/_components/roles/role-form-dialog.tsx` — add `try/catch` to `onSubmit` handler
5. `app/(protected)/admin/rbac/_components/groups/group-form-dialog.tsx` — add `try/catch` to `onSubmit` handler
6. `app/(protected)/admin/rbac/_components/permissions/permission-form-dialog.tsx` — add `try/catch` to `onSubmit` handler
7. `app/(protected)/admin/rbac/_components/shared/confirm-delete-dialog.tsx` — add `try/catch` to `handleConfirm`
8. `app/(protected)/admin/rbac/_components/shared/assignment-dialog.tsx` — add `try/catch` to `handleSave`
9. `app/(protected)/admin/rbac/_components/users/add-user-dialog.tsx` — add `try/catch` to `onSubmit` handler
10. `app/(protected)/admin/rbac/_components/users/user-access-dialog.tsx` — add `try/catch` to `handleSave`
11. `app/(protected)/admin/availability/_components/availability-client.tsx` — add `try/catch` to `handleSaveChanges`

**Pattern for RHF forms (files using `handleSubmit`):**

```typescript
const onSubmit = handleSubmit(async (data) => {
  try {
    startTransition(async () => {
      const result = await action(data);
      // guard-style result handling
    });
  } catch (error) {
    showErrorToast(
      (error as Error)?.message ?? 'Action failed. Please try again.'
    );
  }
});
```

**Pattern for non-RHF handlers (confirm-delete, assignment, user-access, availability-client):**
Wrap the `startTransition` call in a try/catch that calls `showErrorToast`.

---

## Task 8: Fix form files — Expand explicit error branches

**Files** that collapse UNAUTHORIZED/FORBIDDEN/UNEXPECTED into a generic fallthrough:

1. `app/(protected)/admin/pages/_components/page-form-dialog.tsx` — `handleResult` has `showErrorToast(result.message)` as final fallthrough. Add explicit `if (result.type === ActionResult.UNEXPECTED)` branch, and separate UNAUTHORIZED/FORBIDDEN.
2. `app/(protected)/admin/rbac/_components/roles/role-form-dialog.tsx` — same pattern in `handleResult`
3. `app/(protected)/admin/rbac/_components/groups/group-form-dialog.tsx` — same
4. `app/(protected)/admin/rbac/_components/permissions/permission-form-dialog.tsx` — same (inline handling)
5. `app/(protected)/admin/rbac/_components/shared/confirm-delete-dialog.tsx` — final `else` clause handles all errors generically. Add explicit UNAUTHORIZED, FORBIDDEN, UNEXPECTED branches.
6. `app/(protected)/admin/rbac/_components/shared/assignment-dialog.tsx` — same
7. `app/(protected)/admin/rbac/_components/users/add-user-dialog.tsx` — same
8. `app/(protected)/admin/rbac/_components/users/user-access-dialog.tsx` — only checks VALIDATION; all other cases fall through. Add explicit SUCCESS, UNAUTHORIZED, FORBIDDEN, UNEXPECTED handling.
9. `app/(protected)/admin/availability/_components/availability-client.tsx` — only checks FORBIDDEN/UNAUTHORIZED/UNEXPECTED; no SUCCESS or VALIDATION branches. Add explicit SUCCESS (re-enable controls) handling.

**Pattern — explicit guard chain:**

```typescript
if (result.type === ActionResult.SUCCESS) {
  // side effect
  return;
}
if (result.type === ActionResult.VALIDATION) {
  // field errors
  return;
}
if (result.type === ActionResult.UNAUTHORIZED) {
  showErrorToast(result.message);
  return;
}
if (result.type === ActionResult.FORBIDDEN) {
  showErrorToast(result.message);
  return;
}
// UNEXPECTED — the fallthrough
showErrorToast(
  result.message ?? 'An unexpected error occurred. Please try again.'
);
```

---

## Task 9: Fix `app/(protected)/admin/layout.tsx` — Remove direct data/ import

**File:** `app/(protected)/admin/layout.tsx`

Line 2: `import { getSessionUserDTO } from '@/data/auth';`

The standard says page files call only `services/`, never `data/` directly. The layout currently calls `getSessionUserDTO` directly from data.

**Fix:** There is already `getSessionUserDTO` imported from `@/data/auth` used at line 14. Since this is the admin root layout and the parent layout (`app/(protected)/layout.tsx`) already runs `requirePageAccess`, the data import here is for rendering the sidebar user info. Create a thin service wrapper or use the existing pattern.

**Verification needed:** Check if a service already wraps `getSessionUserDTO`. If `@/services/user-service` or similar exists, import from there. If not, this may be a pre-existing pattern that requires a new service.

**Note:** This is a gray area — `getSessionUserDTO` is auth data, not a Prisma query. The standard's intent is to prevent business logic in pages. Document this as a required exception or create a `getCurrentUser()` service function.

---

## Task 10: Fix `app/(protected)/admin/pages/page.tsx` — Remove direct data/ import and fix narrowing

**File:** `app/(protected)/admin/pages/page.tsx`

Two violations:

1. **Direct `@/data/auth` import** (line 1): `import { getSessionUserDTO } from '@/data/auth';` — same issue as `layout.tsx`. Should go through a service.

2. **Property-presence narrowing** (lines 41–47):

```typescript
const capabilities: PageRbacCapabilities =
  'type' in capabilitiesResult
    ? { canCreate: false, canUpdate: false, canDelete: false }
    : capabilitiesResult;
```

This uses `'type' in capabilitiesResult` which is unreliable. The correct pattern:

```typescript
if (capabilitiesResult.type !== ActionResult.SUCCESS) {
  // Not a capability object — result is RequirePermissionResult (unauthorized/forbidden)
  // Fall back to no capabilities
}
const capabilities = capabilitiesResult; // TS narrows to PageRbacCapabilities
```

But note: `PageRbacCapabilities` has no `type` property — it's `{ canCreate, canUpdate, canDelete }`. So checking `'type' in result` works to detect the `RequirePermissionResult` union, but it's fragile. Use a proper type guard or cast.

**Recommended fix for narrowing:**

```typescript
// capabilitiesResult is PageRbacCapabilities | RequirePermissionResult
// PageRbacCapabilities has no 'type' property
// RequirePermissionResult has 'type: ActionResult.UNAUTHORIZED | FORBIDDEN'
const capabilities: PageRbacCapabilities =
  'type' in capabilitiesResult
    ? { canCreate: false, canUpdate: false, canDelete: false }
    : capabilitiesResult;
```

This is actually correct for TypeScript narrowing — if `'type' in capabilitiesResult` is false, it must be `PageRbacCapabilities`. The issue is stylistic, not a TypeScript error. The standard wants explicit `result.type === ActionResult.*` checks. Add an explicit check for `RequirePermissionResult` type:

```typescript
if (
  capabilitiesResult.type === ActionResult.UNAUTHORIZED ||
  capabilitiesResult.type === ActionResult.FORBIDDEN
) {
  // handle unauthorized/forbidden
}
const capabilities = capabilitiesResult as PageRbacCapabilities;
```

---

## Task 11: Fix `app/(protected)/admin/bookings/page.tsx` — Call service not action

**File:** `app/(protected)/admin/bookings/page.tsx`

Line 1: `import { getAdminBookingsAction } from "@/actions/admin-bookings-actions";`

The standard says page files call services, not actions. Actions are for client-initiated mutations. For a server component page doing data fetching, it should call a service.

**Fix:** Find or create `getAdminBookingsPageData` in `@/services/booking-service` (or `@/services/admin-booking-service`). Replace `getAdminBookingsAction` with the service call. If the service doesn't exist or returns a different shape, update the service to match.

Check what `actions/admin-bookings-actions.ts` does vs what a service should do. If it's just wrapping a service call, move that to a service and have the page call the service directly.

---

## Task 12: Final Verification — tsc, lint, build

**Verification steps:**

1. `npx tsc --noEmit` — zero TypeScript errors in `app/` and `actions/`
2. `npm run lint` — zero errors in `app/(protected)/admin/` and `actions/`
3. `npm run build` — successful production build
4. Manual review: spot-check 3 random form files that all discriminators are `ActionResult.*` constants

---

## Task Dependencies

- Task 1–5 (action file fixes) are independent of each other and of form/page fixes
- Task 6 (useTransition removal) is independent
- Task 7 (outer try/catch) is independent
- Task 8 (explicit error branches) depends on Task 6 (so discriminators are in place)
- Task 9–11 (page layer fixes) are independent of form fixes
- Task 12 (final verification) depends on all previous tasks

**Recommended order:** Tasks 1–5 (parallel) → Tasks 6–8 (forms, in any order) → Tasks 9–11 (pages) → Task 12 (verification)
