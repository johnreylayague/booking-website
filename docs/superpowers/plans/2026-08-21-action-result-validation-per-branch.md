# Action Result — Add ValidationResult/ConflictResult Per-Branch Types

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Define `ValidationResult<TValidation>` and `ConflictResult<TConflict>` as named per-branch types in `lib/utils/action-result.ts`; rewrite `BaseActionResult<TValidation>` using them; compose `LoginFormState` / `SignupFormState` from shared per-branch types instead of the legacy `BaseActionResult` alias.

**Architecture:** Two-file change. (1) `action-result.ts` extracts VALIDATION and CONFLICT branches into named per-branch types and reuses them inside `BaseActionResult`. (2) `auth-schema.ts` composes `LoginFormState` / `SignupFormState` from per-branch types. No change to action return shapes — `errors` field stays, so consumer forms (admin/cashier/staff login + customer signup) continue working without edits.

**Tech Stack:** Next.js 16 App Router, TypeScript 5.

**Spec:** `docs/notes/layered-architecture.md` — "Composable Per-Branch Result Types".

## Global Constraints

- Field naming stays as `errors` (matches `BaseActionResult.VALIDATION` and CONFLICT). This is intentional — keeps existing consumer forms untouched.
- The per-branch types in `action-result.ts` mirror the service-layer shape (one type per branch, generic over payload).
- No consumer file outside `lib/utils/action-result.ts` and `lib/schemas/auth-schema.ts` is touched.
- The `as LoginFieldErrors` / `as SignupFieldErrors` casts in `actions/auth-actions.ts` are out of scope (separate ticket).

## Doc Compliance Map

| Doc rule | Touched? | Plan task |
| --- | --- | --- |
| Composable Per-Branch Result Types | **Yes** | Task 1 + Task 2 |
| Don't `as` cast to force types | No — `as` casts in auth-actions.ts remain for a separate ticket | — |
| All other doc rules | No | — |

---

### Task 1: Add `ValidationResult<T>` and `ConflictResult<T>` to `action-result.ts`; rewrite `BaseActionResult` using them

**Doc rule applied:** "Composable Per-Branch Result Types" (`docs/notes/layered-architecture.md`).

**Files:**
- Modify: `lib/utils/action-result.ts`

**Interfaces:**
- Consumes: existing `ActionResult` const from the same file.
- Produces:
  - `ValidationResult<TValidation> = { type: VALIDATION; message: string; errors: TValidation }`
  - `ConflictResult<TConflict> = { type: CONFLICT; message: string; errors: TConflict }`
  - `BaseActionResult<TValidation>` rebuilt using the two new types where applicable.

- [ ] **Step 1: Insert `ValidationResult<TValidation>` and `ConflictResult<TConflict>` after `UnexpectedResult`**

```diff
  export type UnexpectedResult = {
    type: typeof ActionResult.UNEXPECTED;
    data: null;
    message: string;
  };
+
+ /** Per-branch result type — VALIDATION carries `errors: TValidation`. */
+ export type ValidationResult<TValidation> = {
+   type: typeof ActionResult.VALIDATION;
+   message: string;
+   errors: TValidation;
+ };
+
+ /** Per-branch result type — CONFLICT carries `errors: TConflict`. */
+ export type ConflictResult<TConflict> = {
+   type: typeof ActionResult.CONFLICT;
+   message: string;
+   errors: TConflict;
+ };
```

- [ ] **Step 2: Rebuild `BaseActionResult<TValidation>` using the new per-branch types**

```diff
  /**
-  * Generic discriminated result; concrete actions narrow the data payload per branch.
-  * NOTE: `NO_MATCHING_PAGE` is intentionally excluded — it is page-access-specific
-  * and not a general server-action result. Use `PageAccessResult` for page access flows.
+  * Generic discriminated result; prefer composing narrow unions from the per-branch
+  * types above (`SuccessResult<T>`, `ValidationResult<T>`, etc.) for new code.
+  * `BaseActionResult<TValidation>` remains for legacy callers.
+  * NOTE: `NO_MATCHING_PAGE` is intentionally excluded — page-access only.
   */
  export type BaseActionResult<TValidation extends object = object> =
    | { type: typeof ActionResult.SUCCESS }
-   | {
-       type: typeof ActionResult.VALIDATION;
-       message: string;
-       errors: TValidation;
-     }
+   | ValidationResult<TValidation>
    | { type: typeof ActionResult.UNAUTHORIZED; message: string }
    | { type: typeof ActionResult.FORBIDDEN; message: string }
-   | { type: typeof ActionResult.CONFLICT; message: string }
+   | ConflictResult<TValidation>
    | { type: typeof ActionResult.UNEXPECTED; message: string };
```

(`ConflictResult<TValidation>` keeps the same generic param as the legacy shape; revisit if CONFLICT needs its own payload type.)

- [ ] **Step 3: Run typecheck**

Run: `npx tsc --noEmit 2>&1 | grep "error TS" | grep -v "auth/.*login/"`
Expected: zero new errors. `BaseActionResult`'s shape is structurally identical to the previous inline version, so callers stay green.

- [ ] **Step 4: Commit**

```bash
git add lib/utils/action-result.ts
git commit -m "refactor(action-result): extract ValidationResult/ConflictResult per-branch types"
```

---

### Task 2: Compose `LoginFormState` / `SignupFormState` from per-branch types

**Doc rule applied:** "Composable Per-Branch Result Types" (`docs/notes/layered-architecture.md`).

**Files:**
- Modify: `lib/schemas/auth-schema.ts`

**Interfaces:**
- Consumes: `SuccessResult`, `ValidationResult`, `UnauthorizedResult`, `UnexpectedResult` from `@/lib/utils/action-result`.
- Produces: `LoginFormState` and `SignupFormState` as explicit unions (no longer aliases of `BaseActionResult`).

- [ ] **Step 1: Replace `BaseActionResult` import and rewrite the form-state types**

```diff
- import { BaseActionResult } from '@/lib/utils/action-result';
+ import type {
+   SuccessResult,
+   ValidationResult,
+   UnauthorizedResult,
+   UnexpectedResult,
+ } from '@/lib/utils/action-result';

  // ...

- export type LoginFormState = BaseActionResult<LoginFieldErrors>;
- export type SignupFormState = BaseActionResult<SignupFieldErrors>;
-
- // Union for shared usage
- export type AuthFormState = LoginFormState | SignupFormState;
+ export type LoginFormState =
+   | SuccessResult<Record<string, never>>
+   | ValidationResult<LoginFieldErrors>
+   | UnauthorizedResult
+   | UnexpectedResult;
+
+ export type SignupFormState =
+   | SuccessResult<Record<string, never>>
+   | ValidationResult<SignupFieldErrors>
+   | UnauthorizedResult
+   | UnexpectedResult;
+
+ /** Union for shared usage */
+ export type AuthFormState = LoginFormState | SignupFormState;
```

- [ ] **Step 2: Verify no consumer breaks**

Run: `rg "BaseActionResult" lib/ app/ actions/ data/ services/`
Expected: only matches in `lib/utils/action-result.ts` (definition). The two form-state types are now composed; consumer forms read `result.errors` which is still present on the `ValidationResult` branch (unchanged).

- [ ] **Step 3: Run typecheck**

Run: `npx tsc --noEmit 2>&1 | grep "error TS" | grep -v "auth/.*login/"`
Expected: zero errors. (`result.errors` reads continue to work because `ValidationResult.errors: TValidation` matches the previous shape.)

- [ ] **Step 4: Smoke-test login flows**

Run: `npm run dev` then visit `/auth/customer/login`, `/auth/admin/login`, `/auth/cashier/login`, `/auth/staff/login`:
- Submit empty fields → expect validation errors render on the form.
- Submit wrong credentials → expect toast.
- Submit valid credentials → expect redirect.

If a form regresses, the per-branch union didn't structurally match `BaseActionResult`. Re-check the union in Step 1.

- [ ] **Step 5: Commit**

```bash
git add lib/schemas/auth-schema.ts
git commit -m "refactor(auth-schema): compose LoginFormState/SignupFormState from per-branch types"
```

---

## Self-Review

**Spec coverage:** Single requirement (composable per-branch types) → 2 tasks.

**Placeholder scan:** No "TBD"/"TODO"/"fill in details" patterns. Test commands and commit messages are concrete.

**Type consistency:**
- `ValidationResult<TValidation>` and `ConflictResult<TConflict>` defined in Task 1 are referenced verbatim in Tasks 1 (BaseActionResult) and 2 (LoginFormState/SignupFormState).
- `errors` field name matches what consumers already read.

**Risk:** `SuccessResult<Record<string, never>>` is a workaround for the empty-success-payload case. If many actions end up needing it, factor a `SuccessResultEmpty` alias in `action-result.ts` (small follow-up).

**Out of scope (flagged for follow-up tickets):**
- `as LoginFieldErrors` / `as SignupFieldErrors` casts in `actions/auth-actions.ts` (separate ticket — see `docs/superpowers/plans/2026-08-21-customer-login-form-layered-alignment.md`).
- Migrating non-auth actions (admin/cashier/staff/court/booking/etc.) off `BaseActionResult` to per-branch composition.
- Same `ActionResult.*` discriminator cleanup in admin/cashier/staff login forms.