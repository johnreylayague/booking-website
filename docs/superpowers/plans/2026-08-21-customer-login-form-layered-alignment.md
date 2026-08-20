# Customer Login Form — Layered Architecture Alignment

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In `app/(public)/auth/customer/_components/customer-login-form.tsx`, replace the four string-literal `result.type === '<discriminator>'` checks with `ActionResult.*` constants, matching the rest of the codebase.

**Architecture:** Single-file edit. Imports change (add `ActionResult`); four `if` lines change. No other files touched.

**Tech Stack:** Next.js 16 App Router, TypeScript 5, `ActionResult` from `@/lib/utils/action-result`.

**Spec:** Driven by `docs/notes/layered-architecture.md` ("Page — Unwrap Result Union Inline") and the project convention of using `ActionResult.*` constants in type discriminators.

## Global Constraints

- Per `docs/notes/layered-architecture.md`: type discriminators must use the shared `ActionResult.*` constants.
- Out of scope (preserved as-is per explicit user direction):
  - Hardcoded credentials in `customer-login-form.tsx` `defaultValues`.
  - `setError(field as keyof LoginFormData, ...)` cast.
  - Schema types in `lib/schemas/auth-schema.ts`.
  - `BaseActionResult<TValidation>` shape and `as` casts in `actions/auth-actions.ts`.

## Doc Compliance Map

Only one rule is touched in this single-file scope.

| Doc rule | Touched? | Plan task |
| --- | --- | --- |
| Page — Unwrap Result Union Inline (no helper unwrap, shared enum) | **Yes** | Task 1 |

All other doc rules are unaffected by this change.

---

### Task 1: Replace string literals with `ActionResult.*` in customer-login-form

**Doc rule applied:** "Page — Unwrap Result Union Inline" (`docs/notes/layered-architecture.md`) — type guards must use the `ActionResult` enum literals.

**Files:**
- Modify: `app/(public)/auth/customer/_components/customer-login-form.tsx:1-13` (imports)
- Modify: `app/(public)/auth/customer/_components/customer-login-form.tsx:36,42,56,61` (type guards)

**Interfaces:**
- Consumes: `ActionResult` const from `@/lib/utils/action-result`; `login()` returning `LoginFormState` (untouched).
- Produces: `onSubmit` whose `if (result.type === ...)` branches use `ActionResult.*` constants instead of string literals.

- [ ] **Step 1: Add `ActionResult` import**

```diff
  import { login } from '@/actions/auth-actions';
  import { loginSchema, type LoginFormData } from '@/lib/schemas/auth-schema';
+ import { ActionResult } from '@/lib/utils/action-result';
  import { Field, FieldLabel, FieldError } from '@/components/ui/field';
```

- [ ] **Step 2: Replace the four string-literal type guards**

```diff
-       if (result.type === 'success') {
+       if (result.type === ActionResult.SUCCESS) {
          router.push('/');
          router.refresh();
          return;
        }

-       if (result.type === 'validation') {
+       if (result.type === ActionResult.VALIDATION) {
          showFormError(result.message);
          Object.entries(result.errors).forEach(([field, messages]) => {
            // body unchanged
          });
          return;
        }

-       if (result.type === 'unauthorized') {
+       if (result.type === ActionResult.UNAUTHORIZED) {
          showErrorToast(result.message);
          return;
        }

-       if (result.type === 'unexpected') {
+       if (result.type === ActionResult.UNEXPECTED) {
          showErrorToast(result.message);
          return;
        }
```

- [ ] **Step 3: Verify no string-literal discriminators remain**

Run: `rg "result\.type === '" app/\(public\)/auth/customer/_components/customer-login-form.tsx`
Expected: zero matches.

- [ ] **Step 4: Run typecheck**

Run: `npx tsc --noEmit 2>&1 | grep "error TS" | grep -v "auth/.*login/"`
Expected: zero errors.

- [ ] **Step 5: Smoke-test the customer login flow**

Run: `npm run dev` then visit `/auth/customer/login`:
- Submit empty fields → expect `VALIDATION` branch → form errors render on email + password.
- Submit wrong credentials → expect `UNAUTHORIZED` branch → toast appears.
- Submit valid credentials → expect `SUCCESS` branch → redirect to `/`.

If any branch regresses, re-check the `ActionResult.*` literal against `lib/utils/action-result.ts`.

- [ ] **Step 6: Commit**

```bash
git add 'app/(public)/auth/customer/_components/customer-login-form.tsx'
git commit -m "refactor(login-form): use ActionResult.* constants in type guards"
```

---

## Self-Review

**Spec coverage:** Single requirement → single task.

**Placeholder scan:** No "TBD"/"TODO"/"fill in details" patterns. Test commands and commit message are concrete.

**Type consistency:** `ActionResult.*` literal names match the exports in `lib/utils/action-result.ts`.

**Out of scope (flagged for follow-up tickets):**
- Same `ActionResult.*` cleanup in admin/cashier/staff login forms.
- Hardcoded credentials in `customer-login-form.tsx` `defaultValues`.
- `BaseActionResult` → per-branch refactor for the action layer.
- `as` cast removal in `actions/auth-actions.ts`.