# Form Action Pattern (Generic Template)

## Overview

The canonical pattern for any client form that mutates server-side state through a Next.js server action.

Replace `<feature>` with the form's domain (e.g. `login`, `signup`, `booking`, `profile`, `court`). The same four files, the same discriminated-union return, the same guard-style handling — only the names and branch payloads change.

**Applies to:** every form that calls a `'use server'` action. The login family (`staff`/`cashier`/`admin`/`customer`) and `bookCourt` are the canonical examples; new forms must match.

---

## 1. The four files

```
<schemas>/<feature>-schema.ts         ← Zod schema + result union (see §1a)
actions/<feature>-actions.ts           ← 'use server' action (the transport)
app/(<route>)/<feature>/_components/
  <feature>-form.tsx                  ← 'use client' form (RHF + zodResolver)
(consumer)                            ← page.tsx / layout.tsx / server-component caller
```

`actions/` is the **transport layer** — its only jobs are parsing form input, calling a service, and mapping the result union to the action response. **Actions never call `data/` directly.** All DB work goes through `services/`. The form calls the action directly — never the service.

**Layer chain (extended):**

```
form → actions/ → services/ → data/ → Prisma
                ↑
                └── (page.tsx also calls services/ for read paths)
```

This extends the page-side rule in `docs/notes/layered-architecture.md` to the action side — same one-way chain, no skipping layers.

### §1a. Where the `<schemas>/` folder lives

Schemas are **feature- or route-based** — co-located with the form that uses them, in a private `_schemas/` folder. The underscore prefix keeps the folder out of Next.js's route space.

| Form lives in                                                      | Schema path                                                  |
| ------------------------------------------------------------------ | ------------------------------------------------------------ |
| `app/(<role>)/<role>/<feature>/_components/` — feature route       | `app/(<role>)/<role>/<feature>/_schemas/<feature>-schema.ts` |
| `app/(<role>)/<role>/_components/` — role-level route              | `app/(<role>)/<role>/_schemas/<feature>-schema.ts`           |
| `components/shared/_components/` or `components/shared/<feature>/` | `components/shared/_schemas/<feature>-schema.ts`             |

Imports always use the full `@/` aliased path (matches the existing convention), e.g.:

```ts
// from app/(public)/auth/_components/customer-login-form.tsx
import {
  loginSchema,
  type LoginFormData,
} from '@/app/(public)/auth/_schemas/auth-schema';

// from components/shared/_components/review-form.tsx
import { reviewFormSchema } from '@/components/shared/_schemas/review-schema';
```

**Legacy:** `lib/schemas/` exists for older forms. New code follows the feature/route-based rule above; legacy files stay where they are until migrated.

---

## 2. Flow tree

```
[onSubmit]                              <feature>-form.tsx
  └─ useForm + zodResolver              client-side validation (RHF)
       └─ action(data)                  <feature>-actions.ts ('use server')
            └─ schema.safeParse         re-validate (server is source of truth)
                 └─ return <FeatureFormState>   4-branch union
                      └─ if (result.type === ActionResult.*)  per-branch UI
                           ├─ SUCCESS     → side effect + router.push(<route>) + router.refresh
                           ├─ VALIDATION  → setError per field (or showFormError)
                           ├─ UNAUTHORIZED → toast / existing AlertDialog
                           └─ UNEXPECTED  → toast
```

The form's `onSubmit` runs **inside** `handleSubmit`; `formState.isSubmitting` drives the submit-button pending state. Do not wrap in `useTransition`.

---

## 3. Schema — `<schemas>/<feature>-schema.ts`

```ts
import { z } from 'zod';
import {
  SuccessResult,
  ValidationResult,
  UnauthorizedResult,
  UnexpectedResult,
} from '@/utils/action-result';

// # 1. Zod schema — single source of truth for input shape + validation rules.
export const <feature>Schema = z.object({
  // <fields>
});
export type <Feature>FormData = z.infer<typeof <feature>Schema>;

// # 2. Field-error shape — one entry per schema key.
export type <Feature>FieldErrors = {
  [K in keyof <Feature>FormData]?: string[];
};

// # 3. Discriminated union — declared at the top of the ACTION file, not here.
// # See §4. The schema file owns the input shape and field-error type only.
```

See `lib/utils/action-result.ts` for the per-branch type definitions. Compose only the branches the action actually returns (drop `VALIDATION`/`UNAUTHORIZED`/`UNEXPECTED` etc. that don't apply).

---

## 4. Action — `actions/<feature>-actions.ts`

```ts
'use server';

import { revalidatePath } from 'next/cache'; // when applicable
import { z } from 'zod';
import { ActionResult } from '@/utils/action-result';
import {
  <feature>Schema,
  type <Feature>FormData,
  type <Feature>FieldErrors,
} from '<schemas>/<feature>-schema';
// # `<schemas>/` = the co-located `_schemas/` path from §1a. Imports use the
// # full `@/` aliased path, e.g. '@/app/(public)/auth/_schemas/auth-schema'.

// # <Feature>FormState — declared locally, directly above the action, so the
// # full set of outcomes is visible without opening another file.
type <Feature>FormState =
  | SuccessResult<<Feature>Payload>
  | ValidationResult<<Feature>FieldErrors>
  | UnauthorizedResult
  | UnexpectedResult;

// # Promise<<Feature>FormState> — placed at top of action for visibility.
// # The return type is the first thing you see; the body only fills details.
export async function <featureAction>(
  data: <Feature>FormData
): Promise<<Feature>FormState> {
  // # 1. Validate. Return VALIDATION — never throw for bad input.
  const parsed = <feature>Schema.safeParse(data);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors as <Feature>FieldErrors,
    };
  }

  // # 2. Run the work. Catch expected errors; map to UNAUTHORIZED/UNEXPECTED.
  try {
    // <do work via services/<feature>-service.ts — never call data/ directly>
    return {
      type: ActionResult.SUCCESS,
      data: { /* payload */ },
      message: '<human-readable success message>',
    };
  } catch (error) {
    console.error('<featureAction> failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'An unexpected error occurred. Please try again.',
    };
  }
}
```

**Rules:**

- `'use server'` at the top — the file is the transport.
- Return value, never throw — TS class info is lost across the boundary.
- `redirect()` does **not** belong here. The client navigates via `router.push` + `router.refresh`.
- For Better Auth failures, branch on `isAPIError(error)` and return `UNAUTHORIZED`.

---

## 5. Form — `app/(<route>)/<feature>/_components/<feature>-form.tsx`

```tsx
'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { ActionResult } from '@/utils/action-result';
import { showErrorToast, showFormError } from '@/utils/toast-utils';
import { <featureAction> } from '@/actions/<feature>-actions';
import { <feature>Schema, type <Feature>FormData } from '<schemas>/<feature>-schema';
// # `<schemas>/` = the co-located `_schemas/` path from §1a. Imports use the
// # full `@/` aliased path, e.g. '@/app/(public)/auth/_schemas/auth-schema'.

export function <Feature>Form() {
  // ── Local state ──────────────────────────────────────────────────────────
  const [showPassword, setShowPassword] = useState(false); // example

  // ── React Hooks ───────────────────────────────────────────────────────────
  const { handleSubmit, control, setError, formState: { isSubmitting } } =
    useForm<<Feature>FormData>({ resolver: zodResolver(<feature>Schema) });
  const router = useRouter();

  // ── Handlers ─────────────────────────────────────────────────────────────
  const onSubmit = handleSubmit(async (data: <Feature>FormData) => {
    try {
      const result = await <featureAction>(data);

      // # Guard-style if (not switch) — project style.
      // # SUCCESS first — TS narrows the union as each branch is handled.
      if (result.type === ActionResult.SUCCESS) {
        router.push('/<success-route>');
        router.refresh();
        return;
      }

      if (result.type === ActionResult.VALIDATION) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (!Array.isArray(messages)) return;
          messages.forEach((message) => {
            setError(field as keyof <Feature>FormData, { message, type: 'server' });
          });
        });
        return;
      }

      if (result.type === ActionResult.UNAUTHORIZED) {
        showErrorToast(result.message);
        return;
      }

      if (result.type === ActionResult.UNEXPECTED) {
        showErrorToast(result.message);
        return;
      }
    } catch (error) {
      // # Outer try/catch — only for browser/network failures.
      // # Across the server/client boundary, class identity is lost — use `as Error` and fall back.
      showErrorToast(
        (error as Error)?.message ?? 'Action failed. Please try again.'
      );
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {/* <Controller>... per field */}
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Submitting...' : 'Submit'}
      </Button>
    </form>
  );
}
```

**Rules:**

- Use `formState.isSubmitting` for the submit-pending UI. Do **not** wrap in `useTransition`.
- Type guards use `ActionResult.*` constants — never string literals (matches `docs/notes/layered-architecture.md`).
- Handlers above `return`. State/hooks grouped at top.
- `Object.entries(result.errors)` only runs on `VALIDATION` — TS narrows the union before the loop.

---

## 6. Type-guard table

| `result.type`               | Client action                                                                                                         |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `ActionResult.SUCCESS`      | Side effect (set state, advance step) + `router.push(<route>)` + `router.refresh()`                                   |
| `ActionResult.VALIDATION`   | `showFormError(result.message)`, then `setError(field, { message, type: 'server' })` per field                        |
| `ActionResult.UNAUTHORIZED` | `showErrorToast(result.message)`. Do **not** auto-redirect — reuse an existing `AlertDialog` if the user is mid-flow. |
| `ActionResult.FORBIDDEN`    | `showErrorToast(result.message)`                                                                                      |
| `ActionResult.NOT_FOUND`    | `showErrorToast(result.message)` (or `notFound()` from a server caller)                                               |
| `ActionResult.CONFLICT`     | `showFormError(result.message)` + `setError` per field                                                                |
| `ActionResult.UNEXPECTED`   | `showErrorToast(result.message)`                                                                                      |

Only handle the branches the action actually returns. With a narrow union, TS narrows `result.data` after the last explicit guard — no `!== SUCCESS` fallback needed.

---

## 7. Variations

- **Server-side navigation** — if the action must `redirect()` (e.g. after a destructive op), call `redirect()` from the page/layout, not the action. The action returns a branch; the caller decides navigation.
- **Side effects** — `revalidatePath('<route>')` belongs inside the action after successful mutation, before `return SUCCESS`.
- **Files / uploads** — pass `FormData` instead of a typed object; the action's `schema.safeParse(formData)` parses it. The form builds `FormData` with `Object.entries(data).forEach(([k, v]) => formData.set(k, v ?? ''))`.
- **Confirmation dialogs** — for destructive actions, gate the `onSubmit` body with a confirm state before calling the action.
- **Multi-step forms** — `result.data` on `SUCCESS` carries the next-step payload (e.g. `{ referenceNumber }`); the client advances `step` state instead of `router.push`.

---

## 8. Anti-patterns

- **String-literal discriminators** — `if (result.type === 'success')`. Use `ActionResult.SUCCESS`.
- **Property-presence discrimination** — `if (result?.errors)` (current admin/staff/cashier login form style). Brittle: silent fall-through on non-validation branches. Switch to `result.type === ActionResult.VALIDATION`.
- **`useTransition` wrapping RHF submit** — flicker between `isPending` and `isSubmitting`. Use `formState.isSubmitting` only.
- **Throwing from the action** for known failure modes — TS class info is lost across the boundary; client sees plain `Error`. Return a branch instead.
- **`redirect()` inside the action** — `redirect()` lives in pages/layouts. The client navigates.
- **Auto-redirect on `UNAUTHORIZED`** — the user is mid-flow. Reuse an existing `AlertDialog` or `showErrorToast`.
- **Helper-unwrapping the result** — `unwrap(result)`. Inline the per-branch guards so the union stays visible at the call site.
- **`as` casts on `result.data`** — let TS narrow. If narrowing is awkward, the union is too wide; trim it.
- **Skipping the outer `try/catch`** — needed for browser/network failures that the action cannot catch.

---

## 9. Reference examples

File paths only — **never line numbers**. This doc is a format guide, not a
mirror of the code; line references rot on the next edit.

| Feature                 | Action                                                   | Form                                         | Schema                                                                                                                 |
| ----------------------- | -------------------------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Customer login / signup | `actions/auth-actions.ts`                                | `app/(public)/auth/customer/_components/`    | `@/app/(public)/auth/_schemas/auth-schema.ts`                                                                          |
| Court booking           | `actions/booking-actions.ts`                             | `components/shared/booking-panel-client.tsx` | `@/app/(public)/courts/[id]/_schemas/booking-schema.ts`                                                                |
| RBAC admin CRUD         | `actions/*-actions.ts` (group/role/permission/user-rbac) | `app/(protected)/admin/rbac/`                | `lib/schemas/rbac-schema.ts` (legacy centralized — see §1a; new schemas co-locate under the form's `_schemas/` folder) |

---

## 10. Related

- `docs/notes/layered-architecture.md` — result-union narrowing, `ActionResult` constants.
