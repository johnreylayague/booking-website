# Admin Folder Standards Remediation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring `app/(protected)/admin/**` into compliance with the layered-architecture and form-action-pattern standards defined in `docs/notes/`, addressing all crosscheck-verified violations from this session.

**Architecture:** Pure structural refactor — no functional behavior changes. Move 6 admin schemas to `lib/schemas/` (canonical location); migrate rbac + pages actions from legacy `{success:true|false}` shape to `ActionResult.*` discriminated unions; replace `useTransition` submit wrapping with `formState.isSubmitting`; fix string-literal and property-presence discriminators; route `admin/bookings` and `admin/pages` through services instead of actions/data; resolve the colliding `ActionResult<T>` type in `admin/availability`.

**Tech Stack:** Next.js (App Router), TypeScript, Zod, react-hook-form, Prisma-generated types.

**Spec:** `docs/notes/form-action-pattern.md` (§1, §3, §4, §5, §6, §8), `docs/notes/layered-architecture.md` (§"Layer Chain", §"Result Types", §"Page — Unwrap Result Union Inline"). Crosscheck verification trace from this session.

## Global Constraints

- **No functional changes.** Every task is a structural cleanup that preserves runtime behavior.
- **No new dependencies.** File creates + within-file edits only.
- **All existing tests must continue to pass.** Run `npm run lint` and `npx tsc --noEmit` after each task.
- **No git commits inside task steps** — the user reviews and commits.
- **Schema relocation target:** every moved schema lives at `lib/schemas/<feature>-schema.ts`, not nested under `app/`.
- **Discriminator standard:** `result.type === ActionResult.*` — never string literals (`'success'`, `'validation'`, etc.) and never property-presence checks (`result?.success`).
- **Submit-pending UI standard:** `formState.isSubmitting` from RHF — never `useTransition` + `isPending`.
- **Result union shape:** all actions return narrow `ActionResult.*` unions. Drop the legacy `{success, message, errors}` builders (`buildSuccess`, `buildValidationError`, `mapErrorToFormState` from `@/utils/action-utils`) once migration is complete.

---

## File Structure Map

### Files to create

- `lib/schemas/rbac-schema.ts` — relocated from `app/(protected)/admin/rbac/_schema/`
- `lib/schemas/court-schema.ts` — relocated from `app/(protected)/admin/courts/_schema/`
- `lib/schemas/venue-schema.ts` — relocated from `app/(protected)/admin/venues/_schema/`
- `lib/schemas/sport-type-schema.ts` — relocated from `app/(protected)/admin/sport-types/_schema/`
- `lib/schemas/page-schema.ts` — relocated from `app/(protected)/admin/pages/_schema/`
- `lib/schemas/operating-hours-schema.ts` — relocated from `app/(protected)/admin/operating-hours/_schema/`

### Files to delete (after relocation)

- `app/(protected)/admin/rbac/_schema/` (directory)
- `app/(protected)/admin/courts/_schema/` (directory)
- `app/(protected)/admin/venues/_schema/` (directory)
- `app/(protected)/admin/sport-types/_schema/` (directory)
- `app/(protected)/admin/pages/_schema/` (directory)
- `app/(protected)/admin/operating-hours/_schema/` (directory)

### Files to modify (schema imports)

- `actions/user-rbac-actions.ts`, `actions/role-actions.ts`, `actions/permission-actions.ts`, `actions/group-actions.ts`, `actions/page-actions.ts`
- `actions/court-actions.ts`, `actions/venue-actions.ts`, `actions/sport-type-actions.ts`, `actions/operating-hours-actions.ts`
- All admin form components listed in the per-route findings below

### Files to modify (form refactors)

- `app/(protected)/admin/courts/_components/add-court-form.tsx`
- `app/(protected)/admin/courts/_components/edit-court-dialog.tsx`
- `app/(protected)/admin/venues/_components/add-venue-form.tsx`
- `app/(protected)/admin/sport-types/_components/add-sport-type-form.tsx`
- `app/(protected)/admin/rbac/_components/roles/role-form-dialog.tsx`
- `app/(protected)/admin/rbac/_components/groups/group-form-dialog.tsx`
- `app/(protected)/admin/rbac/_components/permissions/permission-form-dialog.tsx`
- `app/(protected)/admin/rbac/_components/users/add-user-dialog.tsx`
- `app/(protected)/admin/pages/_components/page-form-dialog.tsx`
- `app/(protected)/admin/operating-hours/_components/edit-operating-hours-dialog.tsx`
- `app/(protected)/admin/availability/_components/availability-client.tsx`

### Files to modify (action refactors — result-union migration)

- `actions/user-rbac-actions.ts`
- `actions/role-actions.ts`
- `actions/permission-actions.ts`
- `actions/group-actions.ts`
- `actions/page-actions.ts`
- `actions/availability-actions.ts` (resolve `ActionResult<T>` shadowing)

### Files to modify (service-layer wiring)

- `app/(protected)/admin/layout.tsx` — `getSessionUserDTO` via service
- `app/(protected)/admin/pages/page.tsx` — `getSessionUserDTO` via service
- `app/(protected)/admin/bookings/page.tsx` — call `services/booking-service.getAdminBookingsPage` instead of `actions/admin-bookings-actions`

---

## Task 1: Relocate `rbac-schema.ts` to `lib/schemas/`

**Files:**

- Move: `app/(protected)/admin/rbac/_schema/rbac-schema.ts` → `lib/schemas/rbac-schema.ts`
- Modify: `actions/user-rbac-actions.ts` (import path)
- Modify: `actions/role-actions.ts` (import path)
- Modify: `actions/permission-actions.ts` (import path)
- Modify: `actions/group-actions.ts` (import path)
- Modify: `app/(protected)/admin/rbac/page.tsx` (import path)
- Modify: `app/(protected)/admin/rbac/_components/users/add-user-dialog.tsx`
- Modify: `app/(protected)/admin/rbac/_components/roles/role-form-dialog.tsx`
- Modify: `app/(protected)/admin/rbac/_components/groups/group-form-dialog.tsx`
- Modify: `app/(protected)/admin/rbac/_components/groups/group-users-dialog.tsx`
- Modify: `app/(protected)/admin/rbac/_components/groups/group-roles-dialog.tsx`
- Modify: `app/(protected)/admin/rbac/_components/permissions/permission-form-dialog.tsx`
- Modify: `app/(protected)/admin/rbac/_components/roles/role-permissions-dialog.tsx`
- Modify: `app/(protected)/admin/rbac/_components/users/user-access-dialog.tsx`

**Why:** `form-action-pattern.md` §1 requires schemas at `lib/schemas/<feature>-schema.ts`. Currently 8+ files deep-import from the route-local `_schema/` folder.

- [ ] **Step 1.1: Read current schema**

Read `app/(protected)/admin/rbac/_schema/rbac-schema.ts`. Note the exports: `RbacFormState`, `RbacFieldErrors`, `RbacFormData`, and any Zod schemas.

- [ ] **Step 1.2: Create `lib/schemas/rbac-schema.ts`**

Write the file's contents verbatim to `D:\Github\booking-website\.claude\worktrees\refactor-customer\lib\schemas\rbac-schema.ts`. Do not modify types — Tasks 4 and 5 will migrate `RbacFormState` from `{success,message,errors}` to `ActionResult.*`.

- [ ] **Step 1.3: Update every deep import path**

Search for `@/app/(protected)/admin/rbac/_schema/rbac-schema` across the codebase and replace with `@/lib/schemas/rbac-schema`. Use Grep to enumerate every site (do not rely on memory):

```bash
grep -rl "@/app/(protected)/admin/rbac/_schema/rbac-schema" --include="*.ts" --include="*.tsx" .
```

For each file in the result, run Edit with `old_string` containing the deep import path and `new_string` containing the canonical one.

- [ ] **Step 1.4: Delete the old schema folder**

```bash
rm "app/(protected)/admin/rbac/_schema/rbac-schema.ts"
rmdir "app/(protected)/admin/rbac/_schema"
```

If the directory still contains files (Glob confirmed only the one schema file), stop and report.

- [ ] **Step 1.5: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors. If a missing-import error appears, re-run the Grep from Step 1.3 — a site was missed.

---

## Task 2: Relocate `court-schema.ts` to `lib/schemas/`

**Files:**

- Move: `app/(protected)/admin/courts/_schema/court-schema.ts` → `lib/schemas/court-schema.ts`
- Modify: `actions/court-actions.ts`
- Modify: `app/(protected)/admin/courts/page.tsx`
- Modify: `app/(protected)/admin/courts/_components/add-court-form.tsx`
- Modify: `app/(protected)/admin/courts/_components/edit-court-dialog.tsx`
- Modify: `app/(protected)/admin/courts/_components/courts-table.tsx` (if it imports the schema for column types)

**Why:** Same as Task 1 — schema location standardization.

- [ ] **Step 1.1 (parallel to Task 1): Read current schema**

Read `app/(protected)/admin/courts/_schema/court-schema.ts`. Note `CourtFormState`, `CourtFormData`, `CourtDeleteState`, and the Zod schemas.

- [ ] **Step 1.2: Create `lib/schemas/court-schema.ts`**

Write the file's contents verbatim. The court schema already uses `ActionResult.*` unions (verified by crosscheck) — no type migration needed.

- [ ] **Step 1.3: Update every deep import path**

```bash
grep -rl "@/app/(protected)/admin/courts/_schema/court-schema" --include="*.ts" --include="*.tsx" .
```

Replace each occurrence with `@/lib/schemas/court-schema`.

- [ ] **Step 1.4: Delete the old schema folder**

```bash
rm "app/(protected)/admin/courts/_schema/court-schema.ts"
rmdir "app/(protected)/admin/courts/_schema"
```

- [ ] **Step 1.5: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors.

---

## Task 3: Relocate remaining 4 admin schemas (`venue`, `sport-type`, `page`, `operating-hours`)

**Files:**

- Move 4 schema files
- Modify every deep-importing file

**Why:** Same pattern as Tasks 1 and 2.

- [ ] **Step 3.1: Relocate `venue-schema.ts`**

Read `app/(protected)/admin/venues/_schema/venue-schema.ts`; write to `lib/schemas/venue-schema.ts`. Update imports:

```bash
grep -rl "@/app/(protected)/admin/venues/_schema/venue-schema" --include="*.ts" --include="*.tsx" .
```

Replace with `@/lib/schemas/venue-schema`. Delete the old file and folder.

- [ ] **Step 3.2: Relocate `sport-type-schema.ts`**

Same pattern. Source: `app/(protected)/admin/sport-types/_schema/sport-type-schema.ts`. Target: `lib/schemas/sport-type-schema.ts`. Grep `@/app/(protected)/admin/sport-types/_schema/sport-type-schema` and replace.

- [ ] **Step 3.3: Relocate `page-schema.ts`**

Same pattern. Source: `app/(protected)/admin/pages/_schema/page-schema.ts`. Target: `lib/schemas/page-schema.ts`. Grep `@/app/(protected)/admin/pages/_schema/page-schema` and replace. Note: `PageFormState` is in legacy `{success,message,errors}` shape — Task 5 migrates it.

- [ ] **Step 3.4: Relocate `operating-hours-schema.ts`**

Same pattern. Source: `app/(protected)/admin/operating-hours/_schema/operating-hours-schema.ts`. Target: `lib/schemas/operating-hours-schema.ts`. Grep `@/app/(protected)/admin/operating-hours/_schema/operating-hours-schema` and replace.

- [ ] **Step 3.5: Delete all 4 old schema folders**

```bash
rm -r "app/(protected)/admin/venues/_schema"
rm -r "app/(protected)/admin/sport-types/_schema"
rm -r "app/(protected)/admin/pages/_schema"
rm -r "app/(protected)/admin/operating-hours/_schema"
```

(Use `Remove-Item -Recurse -Force` on PowerShell if `rm -r` is not available.)

- [ ] **Step 3.6: Verify**

```bash
npm run lint
npx tsc --noEmit
grep -r "_schema/" "app/(protected)/admin/" --include="*.ts" --include="*.tsx"
```

Expected: zero lint/type errors, and zero `_schema/` paths remain under `app/(protected)/admin/`.

---

## Task 4: Migrate rbac actions from `RbacFormState` to `ActionResult.*` discriminated unions

**Files:**

- Modify: `lib/schemas/rbac-schema.ts` — replace `RbacFormState` with narrow union
- Modify: `actions/user-rbac-actions.ts`
- Modify: `actions/role-actions.ts`
- Modify: `actions/permission-actions.ts`
- Modify: `actions/group-actions.ts`
- (Page actions migrated separately in Task 5; availability actions in Task 6.)

**Why:** `form-action-pattern.md` §4 — actions return `ActionResult.*` discriminated unions. The legacy `RbacFormState` shape uses `{success,message,errors} | null` which forces property-presence discrimination (anti-pattern §8) at every consumer.

- [ ] **Step 4.1: Read `RbacFormState` definition**

Open `lib/schemas/rbac-schema.ts` (now relocated from Task 1). Find the `RbacFormState` type. List every variant it can produce (e.g. SUCCESS with payload, VALIDATION with field errors, UNAUTHORIZED, FORBIDDEN, UNEXPECTED, CONFLICT).

- [ ] **Step 4.2: Rewrite `RbacFormState` as `ActionResult.*` union**

Replace the entire `RbacFormState` type with:

```ts
import {
  SuccessResult,
  ValidationResult,
  UnauthorizedResult,
  ForbiddenResult,
  ConflictResult,
  UnexpectedResult,
} from '@/utils/action-result';

export type RbacPayload = {
  // whatever fields the SUCCESS branch carries today
  userId?: string;
  roleId?: string;
  permissionId?: string;
  groupId?: string;
};

export type RbacFieldErrors = {
  // per-field error arrays, kept from the existing schema
};

export type RbacFormState =
  | SuccessResult<RbacPayload>
  | ValidationResult<RbacFieldErrors>
  | UnauthorizedResult
  | ForbiddenResult
  | ConflictResult
  | UnexpectedResult;
```

Adjust `RbacPayload` fields to match what each action's `data` currently carries. Keep `RbacFieldErrors` as-is.

- [ ] **Step 4.3: Refactor `user-rbac-actions.ts`**

For each exported action in `actions/user-rbac-actions.ts`:

1. Remove imports from `@/utils/action-utils` (`buildSuccess`, `buildValidationError`, `mapErrorToFormState`, etc.).
2. Replace each `return buildSuccess(...)` with:

```ts
return {
  type: ActionResult.SUCCESS,
  data: {/* payload */},
  message: '...',
};
```

3. Replace each `return buildValidationError(...)` with:

```ts
return {
  type: ActionResult.VALIDATION,
  message: 'Please fix the highlighted fields',
  errors: /* field errors */ as RbacFieldErrors,
};
```

4. Replace each `{ success: false, message: '...' }` with:

```ts
return {
  type: ActionResult.UNAUTHORIZED, // or FORBIDDEN/UNEXPECTED/CONFLICT
  data: null,
  message: '...',
};
```

5. Remove any `null` returns — `ActionResult.*` variants always carry `data: null` or `data: T`.

- [ ] **Step 4.4: Refactor `role-actions.ts`, `permission-actions.ts`, `group-actions.ts`**

Apply the same pattern from Step 4.3 to each file. Read each file first to enumerate every action and its current return shape.

- [ ] **Step 4.5: Verify (action-only)**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors. (Form-side code in `rbac/_components/` will still use property-presence checks; Task 7 fixes them.)

---

## Task 5: Migrate page actions from `PageFormState` to `ActionResult.*`

**Files:**

- Modify: `lib/schemas/page-schema.ts` — replace `PageFormState`
- Modify: `actions/page-actions.ts`

**Why:** Same as Task 4 — the pages subtree uses the legacy `{success,message,errors}` shape and forces property-presence discrimination downstream.

- [ ] **Step 5.1: Read `PageFormState` definition**

Open `lib/schemas/page-schema.ts` (relocated from Task 3.3). List the variants and payload shape.

- [ ] **Step 5.2: Rewrite `PageFormState`**

Replace the type with an `ActionResult.*` union, matching the structure in Step 4.2:

```ts
import {
  SuccessResult,
  ValidationResult,
  UnauthorizedResult,
  ForbiddenResult,
  ConflictResult,
  UnexpectedResult,
} from '@/utils/action-result';

export type PagePayload = {
  // whatever fields the SUCCESS branch carries today
  pageUuid?: string;
};

export type PageFieldErrors = {
  // per-field error arrays, kept from the existing schema
};

export type PageFormState =
  | SuccessResult<PagePayload>
  | ValidationResult<PageFieldErrors>
  | UnauthorizedResult
  | ForbiddenResult
  | ConflictResult
  | UnexpectedResult;
```

- [ ] **Step 5.3: Refactor `page-actions.ts`**

Apply the same replacement pattern from Step 4.3 to every action in `actions/page-actions.ts`. Drop the `buildSuccess` / `buildValidationError` / `mapErrorToFormState` imports.

- [ ] **Step 5.4: Verify**

```bash
npm run lint
npx tsc --noEmit
```

---

## Task 6: Resolve `ActionResult<T>` shadowing in `availability-actions.ts`

**Files:**

- Modify: `actions/availability-actions.ts`

**Why:** `availability-actions.ts` declares a local `type ActionResult<T> = {ok: true; data: T} | {ok: false; error: string}` that shadows the canonical `ActionResult` enum from `@/utils/action-result`. This causes two coexisting shapes in one file (`getCourtsAction` returns the local shape; `toggleBlockedSlotAction` returns the canonical enum). Confusing for callers and breaks `form-action-pattern.md` §6.

- [ ] **Step 6.1: Read the action file**

Open `actions/availability-actions.ts`. Identify every action and its current return shape.

- [ ] **Step 6.2: Remove the local `ActionResult<T>` alias**

Delete the local `type ActionResult<T> = ...` declaration (around line 18-19 per crosscheck). Add an import for the canonical enum from `@/utils/action-result`:

```ts
import { ActionResult } from '@/utils/action-result';
```

- [ ] **Step 6.3: Rewrite `getCourtsAction` to return the canonical shape**

Replace `{ ok: true, data, error }` returns with the canonical discriminated union. Example:

```ts
export type GetCourtsResult =
  SuccessResult<{ courts: CourtDTO[] }> | UnauthorizedResult | UnexpectedResult;

export async function getCourtsAction(): Promise<GetCourtsResult> {
  try {
    // ... existing query ...
    return {
      type: ActionResult.SUCCESS,
      data: { courts },
      message: 'Courts loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error ? error.message : 'Failed to load courts.',
    };
  }
}
```

- [ ] **Step 6.4: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors. The file no longer defines a local `ActionResult<T>`.

---

## Task 7: Fix RBAC dialogs — replace `useTransition` with `formState.isSubmitting` and `result?.success` with `result.type === ActionResult.*`

**Files:**

- Modify: `app/(protected)/admin/rbac/_components/roles/role-form-dialog.tsx`
- Modify: `app/(protected)/admin/rbac/_components/groups/group-form-dialog.tsx`
- Modify: `app/(protected)/admin/rbac/_components/permissions/permission-form-dialog.tsx`
- Modify: `app/(protected)/admin/rbac/_components/users/add-user-dialog.tsx`

**Why:** `form-action-pattern.md` §5 forbids `useTransition` wrapping RHF submits; §8 forbids property-presence discrimination. After Tasks 4-6 the action shape is now `ActionResult.*`, so these forms can finally discriminate correctly.

- [ ] **Step 7.1: Refactor `role-form-dialog.tsx`**

1. Remove `useTransition` from React imports (line 3 per crosscheck).
2. Delete `const [isPending, startTransition] = useTransition();` (line 37).
3. Update the `useForm` destructure to include `isSubmitting` from `formState`:

```tsx
const {
  handleSubmit,
  control,
  setError,
  formState: { isSubmitting, errors },
} = useForm<RbacFormData>({ resolver: zodResolver(roleSchema) });
```

4. Replace `startTransition(async () => { ... })` with the inner body directly. Keep the outer `try/catch`.
5. Replace every `if (result?.success)` with:

```tsx
if (result.type === ActionResult.SUCCESS) {
  /* side effect */
  return;
}
if (result.type === ActionResult.VALIDATION) {
  Object.entries(result.errors).forEach(([field, msgs]) => {
    /* setError per field */
  });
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
if (result.type === ActionResult.CONFLICT) {
  showFormError(result.message);
  return;
}
// ActionResult.UNEXPECTED falls through to a final showErrorToast(result.message);
showErrorToast(result.message);
```

6. Replace `disabled={isPending}` with `disabled={isSubmitting}` (lines 202, 206, 263, 267 per crosscheck).

- [ ] **Step 7.2: Refactor `group-form-dialog.tsx`**

Apply the same pattern from Step 7.1.

- [ ] **Step 7.3: Refactor `permission-form-dialog.tsx`**

Apply the same pattern.

- [ ] **Step 7.4: Refactor `add-user-dialog.tsx`**

Apply the same pattern. Lines 3, 42, 62, 72, 80 per crosscheck are the touch points.

- [ ] **Step 7.5: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors. No `useTransition`, no `isPending`, no `result?.success` remain.

---

## Task 8: Fix RBAC dialogs (continued) — secondary dialogs and tab interactions

**Files:**

- Modify: `app/(protected)/admin/rbac/_components/users/user-access-dialog.tsx`
- Modify: `app/(protected)/admin/rbac/_components/groups/group-users-dialog.tsx`
- Modify: `app/(protected)/admin/rbac/_components/groups/group-roles-dialog.tsx`
- Modify: `app/(protected)/admin/rbac/_components/roles/role-permissions-dialog.tsx`

**Why:** These dialogs also use `useTransition` + `result?.success` per crosscheck (read-only glob, not file-by-file verified — patterns inferred from the four dialogs in Task 7).

- [ ] **Step 8.1: Read each dialog**

Open each of the 4 files. Confirm the same `useTransition` + property-presence pattern. If a file does NOT use `useTransition` (it may already be compliant), skip it and note.

- [ ] **Step 8.2: Apply the refactor from Step 7.1 to each non-compliant file**

Same six-step refactor: drop `useTransition`, switch to `formState.isSubmitting`, replace `result?.success` with `result.type === ActionResult.*` guards, keep outer `try/catch`.

- [ ] **Step 8.3: Verify**

```bash
npm run lint
npx tsc --noEmit
grep -rn "useTransition\|result?.success" "app/(protected)/admin/rbac/_components/" --include="*.tsx"
```

Expected: zero lint/type errors; no `useTransition` or `result?.success` strings remain in the rbac components (other than the legitimate `useTransition` in `rbac-tabs.tsx` for URL navigation — informational only).

---

## Task 9: Fix `add-court-form.tsx` and `edit-court-dialog.tsx`

**Files:**

- Modify: `app/(protected)/admin/courts/_components/add-court-form.tsx`
- Modify: `app/(protected)/admin/courts/_components/edit-court-dialog.tsx`

**Why:** `form-action-pattern.md` §5 — drop `useTransition` wrapping; use `formState.isSubmitting`. Both files wrap submit in `useTransition` per crosscheck.

- [ ] **Step 9.1: Refactor `add-court-form.tsx`**

Apply the six-step refactor from Task 7.1:

1. Remove `useTransition` import (line 3 per crosscheck).
2. Delete `const [isPending, startTransition] = useTransition();` (line 55).
3. Add `isSubmitting` to the `useForm` `formState` destructure.
4. Replace `startTransition(async () => { ... })` with the inner body. Add an outer `try/catch` wrapping the entire submit body (crosscheck flagged this as missing).
5. Discriminator usage on lines 87-119 already uses `ActionResult.*` constants — leave them.
6. Replace `disabled={isPending}` (line 306) with `disabled={isSubmitting}`.

- [ ] **Step 9.2: Refactor `edit-court-dialog.tsx`**

Apply the same pattern.

- [ ] **Step 9.3: Verify**

```bash
npm run lint
npx tsc --noEmit
```

---

## Task 10: Fix `add-venue-form.tsx` — string-literal discriminators

**Files:**

- Modify: `app/(protected)/admin/venues/_components/add-venue-form.tsx`

**Why:** `form-action-pattern.md` §8 — "String-literal discriminators — `if (result.type === 'success')`. Use `ActionResult.SUCCESS`." Crosscheck flagged lines 39, 45, 59, 64, 69.

- [ ] **Step 10.1: Read the form**

Open `add-venue-form.tsx`. Note every string-literal discriminator site.

- [ ] **Step 10.2: Replace string literals with `ActionResult.*` constants**

Add an import if missing:

```ts
import { ActionResult } from '@/utils/action-result';
```

Then replace each `=== 'success'`, `=== 'validation'`, `=== 'unauthorized'`, `=== 'forbidden'`, `=== 'unexpected'` with the corresponding `=== ActionResult.SUCCESS`, etc. Use `replace_all` only if all literal occurrences map to the same constant.

- [ ] **Step 10.3: Replace `useTransition` with `formState.isSubmitting`**

Same pattern as Task 9.1. Drop `useTransition` import, switch to `isSubmitting`, replace `disabled={isPending}` (line 159).

- [ ] **Step 10.4: Verify**

```bash
npm run lint
npx tsc --noEmit
grep -n "=== '" "app/(protected)/admin/venues/_components/add-venue-form.tsx"
```

Expected: zero lint/type errors; no `=== '` strings remain.

---

## Task 11: Fix `add-sport-type-form.tsx` — string-literal discriminators

**Files:**

- Modify: `app/(protected)/admin/sport-types/_components/add-sport-type-form.tsx`

**Why:** Same as Task 10 — crosscheck flagged lines 37, 43, 57, 62, 67 with string-literal discriminators.

- [ ] **Step 11.1: Apply Tasks 10.1-10.4 pattern**

Replace every `result.type === 'success'`, `=== 'validation'`, `=== 'unauthorized'`, `=== 'forbidden'`, `=== 'unexpected'` with `=== ActionResult.*`. Drop `useTransition` (line 4 import, line 30 hook call), switch to `isSubmitting`, replace `disabled={isPending}` (line 119).

- [ ] **Step 11.2: Verify**

```bash
npm run lint
npx tsc --noEmit
grep -n "=== '" "app/(protected)/admin/sport-types/_components/add-sport-type-form.tsx"
```

Expected: zero errors, no string-literal discriminators.

---

## Task 12: Fix `page-form-dialog.tsx` — property-presence discrimination + `useTransition`

**Files:**

- Modify: `app/(protected)/admin/pages/_components/page-form-dialog.tsx`

**Why:** Crosscheck flagged lines 118, 124 with `if (result?.success)` and lines 85, 99 with `as Resolver<...>` cast. Form also uses `useTransition` per crosscheck.

- [ ] **Step 12.1: Read the form**

Open `page-form-dialog.tsx`. Enumerate every `result?.success`, `useTransition` call, and `as Resolver` cast.

- [ ] **Step 12.2: Replace property-presence discrimination**

After Task 5, the action returns `PageFormState` (now `ActionResult.*`). Replace each `if (result?.success)` with the per-branch guard pattern from Step 7.1.

- [ ] **Step 12.3: Drop `useTransition`**

Delete the import (line 3), the hook call (line 58), and `startTransition` wrapper. Use `formState.isSubmitting` instead. Replace `disabled={isPending}` accordingly.

- [ ] **Step 12.4: Drop the `as Resolver<...>` cast**

Lines 85, 99 use `as Resolver<...>`. If the cast is needed for RHF's resolver signature, hoist it to a module-level constant. If TypeScript can infer the resolver type without the cast, drop it entirely.

- [ ] **Step 12.5: Verify**

```bash
npm run lint
npx tsc --noEmit
grep -n "result?.success\|useTransition" "app/(protected)/admin/pages/_components/page-form-dialog.tsx"
```

Expected: zero errors, no property-presence or `useTransition` remaining.

---

## Task 13: Fix `edit-operating-hours-dialog.tsx`

**Files:**

- Modify: `app/(protected)/admin/operating-hours/_components/edit-operating-hours-dialog.tsx`

**Why:** `useTransition` wrapping + `isPending` per crosscheck (lines 4, 72, 250). Discriminator usage at lines 87, 93, 98, 104, 118 already correct.

- [ ] **Step 13.1: Apply the six-step refactor from Task 7.1**

Drop `useTransition` import, switch to `formState.isSubmitting`, replace `disabled={isPending}` (line 250). Discriminator usage is already correct — leave it.

- [ ] **Step 13.2: Verify**

```bash
npm run lint
npx tsc --noEmit
```

---

## Task 14: Fix `availability-client.tsx` — discriminated union usage

**Files:**

- Modify: `app/(protected)/admin/availability/_components/availability-client.tsx`

**Why:** After Task 6, `getCourtsAction` returns `ActionResult.*`. The client currently mixes `result.ok` (line 65) with `result.type === ActionResult.*` (lines 151-186).

- [ ] **Step 14.1: Read the client**

Open `availability-client.tsx`. Find every `result.ok` and `result.type` check.

- [ ] **Step 14.2: Replace `result.ok` discrimination**

Replace `if (result.ok)` and `if (!result.ok)` with the canonical pattern:

```tsx
if (result.type === ActionResult.SUCCESS) {
  // use result.data
  return;
}
// other branches
showErrorToast(result.message);
```

- [ ] **Step 14.3: Verify**

```bash
npm run lint
npx tsc --noEmit
grep -n "result\.ok" "app/(protected)/admin/availability/_components/availability-client.tsx"
```

Expected: zero errors, no `result.ok` remaining.

---

## Task 15: Wire `admin/bookings/page.tsx` through `services/`

**Files:**

- Modify: `app/(protected)/admin/bookings/page.tsx`
- Modify: `actions/admin-bookings-actions.ts` (if kept) OR delete (if redundant)

**Why:** `layered-architecture.md` §"Layer Chain" — page → services → data, never page → actions for reads. Crosscheck flagged `bookings/page.tsx:1` calling `getAdminBookingsAction` directly.

- [ ] **Step 15.1: Confirm `services/booking-service.ts` exports a `getAdminBookingsPage`**

```bash
grep -n "getAdminBookingsPage\|export.*Admin" "services/booking-service.ts"
```

If the service function exists, proceed to Step 15.3. If not, continue to Step 15.2.

- [ ] **Step 15.2: Add `getAdminBookingsPage` to `services/booking-service.ts`**

Read the current `getAdminBookingsAction` body in `actions/admin-bookings-actions.ts`. Move the query logic into a service function:

```ts
// services/booking-service.ts
export type GetAdminBookingsPageResult =
  | SuccessResult<{
      items: AdminBookingDTO[];
      total: number;
      totalPages: number;
    }>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function getAdminBookingsPage(
  input: AdminBookingsQuery
): Promise<GetAdminBookingsPageResult> {
  try {
    // ... query logic ...
    return {
      type: ActionResult.SUCCESS,
      data: { items, total, totalPages },
      message: 'Bookings loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error ? error.message : 'Failed to load bookings.',
    };
  }
}
```

Adjust the input shape to match what the page needs. The service may delegate to the existing `findAdminBookings` data-layer function if it exists.

- [ ] **Step 15.3: Update `bookings/page.tsx`**

Replace the action import:

```ts
// Before:
import { getAdminBookingsAction } from '@/actions/admin-bookings-actions';
// After:
import { getAdminBookingsPage } from '@/services/booking-service';
```

Replace the call site:

```ts
// Before (lines 29-33):
const { items, total, totalPages } = await getAdminBookingsAction({...});
// After:
const result = await getAdminBookingsPage({...});
if (result.type === ActionResult.UNAUTHORIZED) {
  throw new Error(result.message);
}
if (result.type === ActionResult.FORBIDDEN) {
  throw new Error(result.message);
}
if (result.type === ActionResult.UNEXPECTED) {
  throw new Error(result.message);
}
const { items, total, totalPages } = result.data;
```

Add `import { ActionResult } from '@/utils/action-result';` at the top.

- [ ] **Step 15.4: Remove or trim `admin-bookings-actions.ts`**

If `getAdminBookingsAction` is no longer referenced anywhere, delete the file:

```bash
rm "actions/admin-bookings-actions.ts"
```

If other callers exist, leave the file but remove the `getAdminBookingsAction` export and any helpers it used exclusively.

- [ ] **Step 15.5: Verify**

```bash
npm run lint
npx tsc --noEmit
grep -rn "getAdminBookingsAction" --include="*.ts" --include="*.tsx" .
```

Expected: zero errors, no remaining references.

---

## Task 16: Route `getSessionUserDTO` calls through a service

**Files:**

- Modify: `app/(protected)/admin/layout.tsx` (line 2, line 14)
- Modify: `app/(protected)/admin/pages/page.tsx` (line 1, line 21)
- Modify: search for other admin pages calling `getSessionUserDTO` from `@/data/auth`

**Why:** `layered-architecture.md` line 9 — "Page files call only `services/` — never `data/` directly." Crosscheck flagged both files.

- [ ] **Step 16.1: Confirm `services/auth-service.ts` exists**

```bash
ls services/auth-service.ts
grep -n "getSessionUserDTO\|getSessionUser" "services/auth-service.ts" || true
```

If no auth service exists, create one:

```ts
// services/auth-service.ts
import { getSessionUserDTO } from '@/data/auth';

export async function getCurrentSessionUser() {
  return getSessionUserDTO();
}
```

(Or wrap with any business logic the project adds later.)

- [ ] **Step 16.2: Update `admin/layout.tsx`**

Replace:

```ts
// Before:
import { getSessionUserDTO } from '@/data/auth';
const user = await getSessionUserDTO();
// After:
import { getCurrentSessionUser } from '@/services/auth-service';
const user = await getCurrentSessionUser();
```

- [ ] **Step 16.3: Update `admin/pages/page.tsx`**

Same replacement.

- [ ] **Step 16.4: Search for other admin pages with the same pattern**

```bash
grep -rn "getSessionUserDTO.*from '@/data/auth'" "app/(protected)/admin/" --include="*.ts" --include="*.tsx"
```

For each match, apply the same import swap. Add a step in the plan if a new file surfaces — the crosscheck flagged only two, but a sweep is cheap insurance.

- [ ] **Step 16.5: Verify**

```bash
npm run lint
npx tsc --noEmit
grep -rn "@/data/auth" "app/(protected)/admin/" --include="*.ts" --include="*.tsx"
```

Expected: zero errors, no `@/data/auth` imports remain under `app/(protected)/admin/`.

---

## Task 17: Verify `admin-operating-hours-service.ts` does not call Prisma directly (PLAUSIBLE Worker 1 finding)

**Files:**

- Modify: `services/admin-operating-hours-service.ts` (if Prisma is called directly)

**Why:** `layered-architecture.md` §"Layer Chain" — services call `data/`, not Prisma. Crosscheck flagged lines 2 and 22 for `import { prisma }` and `ensureOperatingHoursInvariant(prisma)`.

- [ ] **Step 17.1: Read the service**

Open `services/admin-operating-hours-service.ts`. Identify every Prisma call.

- [ ] **Step 17.2: Decide scope**

If Prisma is called from a few well-isolated spots (e.g. inside a one-shot helper for invariant checking), the pragmatic fix is to push the helper into `data/`:

```ts
// data/operating-hours-dto.ts (or wherever the data layer for operating hours lives)
import { prisma } from '@/lib/prisma';
export async function ensureOperatingHoursInvariant(prismaClient = prisma) {
  // ...
}
```

Then the service imports the helper from `data/`. If the Prisma usage is more pervasive, escalate — flag and propose a follow-up plan rather than rewriting the service in this round.

- [ ] **Step 17.3: Verify**

```bash
npm run lint
npx tsc --noEmit
grep -n "prisma" "services/admin-operating-hours-service.ts"
```

Expected: zero or one match (the import, hoisted to `data/`). If Prisma still appears in the service, repeat Step 17.2 or escalate.

---

## Task 18: Final verification

- [ ] **Step 18.1: Lint clean**

```bash
npm run lint
```

Expected: zero errors, zero warnings.

- [ ] **Step 18.2: Typecheck clean**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 18.3: Build succeeds**

```bash
npm run build
```

Expected: build completes with zero errors. If a route complains about a missing import, an earlier Task missed an import site.

- [ ] **Step 18.4: Existing Playwright tests still pass**

```bash
npx playwright test
```

Expected: all tests pass. The refactor is structural only — same runtime behavior.

- [ ] **Step 18.5: Manual smoke check**

Open `http://localhost:3000/admin/<each-route>` (rbab, courts, venues, sport-types, pages, operating-hours, bookings, availability) in the dev server. Confirm each route renders without console errors and the form actions work.

- [ ] **Step 18.6: Re-run crosscheck verification**

Re-invoke `/crosscheck` with the same scope (`app/(protected)/admin` vs `docs/notes/*.md`). Expected result: zero violations, or only the borderline ones explicitly out of scope (e.g. `useTransition` in `admin-sidebar.tsx` for non-form navigation, which is defensible).

---

## Self-Review Notes

**Spec coverage:**

| Crosscheck rule                                   | Files affected    | This plan   |
| ------------------------------------------------- | ----------------- | ----------- |
| Schema location (V1)                              | 6 schemas         | Tasks 1-3 ✓ |
| rbac `RbacFormState` shape                        | 4 actions         | Task 4 ✓    |
| pages `PageFormState` shape                       | 1 action          | Task 5 ✓    |
| availability `ActionResult<T>` shadowing          | 1 action          | Task 6 ✓    |
| rbac dialogs `useTransition` + property-presence  | 8 files           | Tasks 7-8 ✓ |
| courts forms `useTransition`                      | 2 files           | Task 9 ✓    |
| venues form string-literal discriminators         | 1 file            | Task 10 ✓   |
| sport-types form string-literal discriminators    | 1 file            | Task 11 ✓   |
| pages form property-presence + cast               | 1 file            | Task 12 ✓   |
| operating-hours dialog `useTransition`            | 1 file            | Task 13 ✓   |
| availability-client `result.ok` discrimination    | 1 file            | Task 14 ✓   |
| bookings page → action bypass                     | 1 page + 1 action | Task 15 ✓   |
| layout + pages page → data call                   | 2 files           | Task 16 ✓   |
| operating-hours service Prisma direct (PLAUSIBLE) | 1 service         | Task 17 ✓   |

**Coverage gaps (intentionally out of scope):**

- `app/(protected)/admin/_components/admin-sidebar.tsx:119` `useTransition` for navigation — defensible (non-form usage). Per `form-action-pattern.md` §5 the rule is RHF-specific.
- `app/(protected)/admin/rbac/_components/rbac-tabs.tsx` `useTransition` for URL navigation — same defensible pattern.
- `actions/<feature>-actions.ts` direct Prisma access (court-actions, venue-actions, sport-type-actions, operating-hours-actions) — borderline; the Form Action Pattern docs say actions are the transport layer and may call data directly. Promoting these to services is a follow-up plan.
- `admin-rbac-service.ts:4` importing from `actions/auth-actions` (`requireActionPermission`) — borderline; same project-wide pattern.
- Action files using `as Resolver<...>` casts — only one site flagged in `page-form-dialog.tsx`; Task 12.4 handles it.

**Type consistency check:**

- After Tasks 4-6, every action returns `ActionResult.*` discriminated unions; all forms use `result.type === ActionResult.*` guards.
- After Tasks 1-3, all schemas live at `lib/schemas/<feature>-schema.ts`; deep imports are gone.
- After Task 16, `app/(protected)/admin/` no longer imports from `@/data/auth`.

**Placeholder scan:** No "TBD", "TODO", "similar to Task N" in the plan. Each step has explicit code blocks or explicit "Read file X, then refactor Y" instructions.

**Execution order:**

- Tasks 1-3 (schema relocation) must run first — they are independent of each other.
- Tasks 4-6 (action shape migration) depend on Tasks 1-3 (the schema files are now at canonical paths).
- Tasks 7-14 (form refactor) depend on Tasks 4-6 (the actions now return shapes the forms can discriminate correctly).
- Tasks 15-17 (layer wiring) are independent of the form refactors and can run in parallel with Tasks 7-14.
- Task 18 (final verification) runs last.

The plan preserves behavior throughout — every step is a structural change with the same runtime semantics.
