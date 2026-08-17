# Migrate Customer Auth Forms to `server-action-client-flow.md` Contract

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Supersedes:** an earlier draft of this plan only addressed the `useTransition` → `isSubmitting` swap. An audit against `docs/notes/server-action-client-flow.md` found 4 broader contract violations (see "Audit findings" below). This plan covers both the original swap and the contract migration, paired atomically per affected file.

**Goal:** Bring `lib/schemas/auth-schema.ts`, `actions/auth-actions.ts`, `app/(public)/auth/customer/_components/customer-login-form.tsx`, and `app/(public)/auth/customer/_components/customer-signup-form.tsx` into compliance with `docs/notes/server-action-client-flow.md`. As part of this, drop `useTransition` in favor of RHF's `formState.isSubmitting`.

**Spec:** `docs/notes/server-action-client-flow.md`

**Tech Stack:** Next.js 16 App Router, React 19, react-hook-form 7.81, zod 4.4, `@hookform/resolvers/zod` 5.4.

---

## Audit findings (why this plan expanded)

Compared against `docs/notes/server-action-client-flow.md`, the login form fails 5 rules:

| Doc rule | Current auth flow | Gap |
|---|---|---|
| Schema returns discriminated union tagged by `type` | `LoginState = { errors?, message?, success? } \| null` (flat shape, no `type`) | ❌ |
| Action returns 5 branches (`success`, `validation`, `unauthorized`, `forbidden`, `unexpected`) | Returns only `{ errors: ... }` or `{ message, success }` | ❌ |
| Client uses guard-style `if (result.type === ...)` | Uses `result?.errors?.form` magic key, no `result.type` checks | ❌ |
| Action takes a typed object (`bookCourt(data)`) | Takes `FormData` (`login(formData)`) | ❌ |
| Outer `try/catch` around `await action(...)` | Missing — a thrown error escapes | ❌ |

The magic `'form'` error key collapses cleanly under the new contract: form-level errors map to either `UNAUTHORIZED` (Better Auth bad creds / APIError) or `UNEXPECTED` (everything else). No field-level error ever lands in `errors.form`.

---

## Global Constraints

- **Scope:** schema + 2 actions + 2 form components + 1 doc. Nothing else.
- **No behavior change for the happy path:** successful login still redirects to `/` and refreshes; successful signup still shows the success toast, calls `reset()`, and switches the parent tab to Login.
- **Atomic, focused commits** — one logical change per task. 5 commits total.
- **No leftover type aliases.** Old `LoginState` / `SignupState` / `LoginErrors` / `SignupErrors` are deleted once consumers migrate (Task 4).
- **Server actions keep `'use server'`.** No behavior changes to `requireAuth`, `requireActionPermission`, `requireAdmin`, `requireStaff` — they are not part of this migration.

---

## File Structure

### Modified (4 source files + 1 doc)

- `lib/schemas/auth-schema.ts` — add `LoginFormState`, `SignupFormState` (using `BaseActionResult<FieldErrors>`); old flat types removed in Task 4.
- `actions/auth-actions.ts` — `login()` and `signup()` return new unions and accept typed data; `requireAuth` / `requireActionPermission` / `requireAdmin` / `requireStaff` unchanged.
- `app/(public)/auth/customer/_components/customer-login-form.tsx` — drop `useTransition` and `FormData`; add outer `try/catch`; guard-style branches on `result.type`; drive button from `formState.isSubmitting`.
- `app/(public)/auth/customer/_components/customer-signup-form.tsx` — same pattern as login form.
- `docs/notes/code-format.md` — append rule #14 (RHF `isSubmitting` instead of `useTransition`).

### Not modified

- `lib/utils/action-result.ts` — `BaseActionResult<TValidation>` is the generic we reuse for both auth states.
- `lib/schemas/booking-schema.ts` — already uses the discriminated-union pattern; reference example.
- `actions/booking-actions.ts` — reference implementation of the contract.
- `customer-auth-tabs.tsx` — unchanged.
- `customer-auth-tabs-fallback.tsx` — unchanged.

---

## Affected Symbols — Full Inventory

`LoginState`, `SignupState`, `LoginErrors`, `SignupErrors` references before this plan:

| File | Lines | Usage |
| --- | --- | --- |
| `lib/schemas/auth-schema.ts` | 19, 20, 22–32 | Type declarations |
| `actions/auth-actions.ts` | 12–16, 25, 33, 38, 59, 102, 113, 122, 130, 139, 144, 156, 167, 178 | Action signatures + return shapes |
| `customer-login-form.tsx` | 7, 17, 36, 38–56 | Form imports + branches on `result?.errors?.form` |
| `customer-signup-form.tsx` | 6, 13–14, 39, 54–82 | Form imports + branches on `result?.errors?.form` |

Audit with: `grep -rnE "\b(LoginState|SignupState|LoginErrors|SignupErrors)\b" app/ actions/ lib/ services/ data/`.

After Task 4, all references are gone — only `LoginFormState` / `SignupFormState` / `LoginFieldErrors` / `SignupFieldErrors` remain.

---

### Task 1: Add discriminated-union types to `lib/schemas/auth-schema.ts`

**Files:**
- Modify: `lib/schemas/auth-schema.ts`

**Interfaces:**
- Produces: `LoginFormState = BaseActionResult<LoginFieldErrors>`, `SignupFormState = BaseActionResult<SignupFieldErrors>`, `LoginFieldErrors`, `SignupFieldErrors`.

- [ ] **Step 1: Read `lib/utils/action-result.ts`**

`BaseActionResult<TValidation>` is the generic 5-branch union we reuse (verified at `lib/utils/action-result.ts:25-31`). Branches: `SUCCESS`, `VALIDATION`, `UNAUTHORIZED`, `FORBIDDEN`, `CONFLICT`, `UNEXPECTED`. Auth will use only `SUCCESS`, `VALIDATION`, `UNAUTHORIZED`, `UNEXPECTED`.

- [ ] **Step 2: Read the current `auth-schema.ts`**

Lines 1-35. Schemas live at lines 3-13; the type block at 15-35 is what we replace.

- [ ] **Step 3: Replace the type block (additive — old types retained temporarily)**

Replace lines 1-35 with:

```ts
import { z } from 'zod';
import { BaseActionResult } from '@/lib/utils/action-result';

export const loginSchema = z.object({
  email: z.string({ message: "Email is required" }).email({ message: "Invalid email address" }),
  password: z.string({ message: "Password is required" }).min(8, "Password must be at least 8 characters"),
});

export const signupSchema = z.object({
  email: z.string({ message: "Email is required" }).email({ message: "Invalid email address" }),
  password: z.string({ message: "Password is required" }).min(8, "Password must be at least 8 characters"),
  name: z.string({ message: "Full name is required" }).min(2, "Name must be at least 2 characters"),
  phone: z.string().nullish(),
});

export type LoginFormData = z.infer<typeof loginSchema>;
export type SignupFormData = z.infer<typeof signupSchema>;

// Field-level error shape (no 'form' magic key — UNAUTHORIZED/UNEXPECTED carry form-level messages)
export type LoginFieldErrors = {
  [K in keyof LoginFormData]?: string[];
};
export type SignupFieldErrors = {
  [K in keyof SignupFormData]?: string[];
};

// Discriminated union result types — mirror server-action-client-flow.md §1
export type LoginFormState = BaseActionResult<LoginFieldErrors>;
export type SignupFormState = BaseActionResult<SignupFieldErrors>;

// Union for shared usage
export type AuthFormState = LoginFormState | SignupFormState;

// ─── Legacy types — kept in this task only; removed in Task 4 ───
export type LoginErrors = keyof LoginFormData | 'form';
export type SignupErrors = keyof SignupFormData | 'form';
export type LoginState = {
  errors?: Partial<Record<LoginErrors, string[]>>;
  message?: string;
  success?: boolean;
} | null;
export type SignupState = {
  errors?: Partial<Record<SignupErrors, string[]>>;
  message?: string;
  success?: boolean;
} | null;
```

The 8 legacy exports remain in this commit so consumers can migrate incrementally. Task 4 deletes them.

- [ ] **Step 4: Verify file shape**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -nE "^export" lib/schemas/auth-schema.ts
```

Expected: 9 exports — `loginSchema`, `signupSchema`, `LoginFormData`, `SignupFormData`, `LoginFieldErrors`, `SignupFieldErrors`, `LoginFormState`, `SignupFormState`, `AuthFormState`, plus 4 legacy (`LoginErrors`, `SignupErrors`, `LoginState`, `SignupState`).

- [ ] **Step 5: Typecheck (additive — old types still in use)**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | head -10
```

Expected: zero errors.

- [ ] **Step 6: Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add lib/schemas/auth-schema.ts && git commit -m "refactor(data): add discriminated LoginFormState/SignupFormState alongside legacy flat types"
```

---

### Task 2: Migrate `login()` action + `customer-login-form.tsx` to the new contract

Paired atomic commit. The action's signature change forces the form to switch simultaneously — otherwise `tsc` fails.

**Files:**
- Modify: `actions/auth-actions.ts` (only `login()`)
- Modify: `app/(public)/auth/customer/_components/customer-login-form.tsx`

**Interfaces:**
- Consumes: `LoginFormState = BaseActionResult<LoginFieldErrors>` from Task 1.
- Produces: `login(data: LoginFormData): Promise<LoginFormState>` — typed object in, discriminated union out.

- [ ] **Step 1: Read `actions/auth-actions.ts` lines 1-25, 130-182**

Confirm the current `login()` signature (`formData: FormData`) and the three return shapes it produces (validation, success, error).

- [ ] **Step 2: Add `ActionResult` import to `auth-actions.ts`**

Add at the top imports block (alphabetical with existing imports):

```ts
import { ActionResult } from '@/lib/utils/action-result';
```

- [ ] **Step 3: Update the `login()`-related type imports**

Replace the legacy `LoginState` / `LoginErrors` imports (lines 12, 14) with:

```ts
import {
  loginSchema,
  type LoginFormData,
  type LoginFieldErrors,
  type LoginFormState,
} from '@/lib/schemas/auth-schema';
```

Note: keep the legacy type imports for `signupSchema` / `SignupState` / `SignupErrors` unchanged at this point — Task 3 owns those.

- [ ] **Step 4: Rewrite `login()`**

Replace lines 130-182 with:

```ts
export async function login(data: LoginFormData): Promise<LoginFormState> {
  const parsed = loginSchema.safeParse(data);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors as LoginFieldErrors,
    };
  }

  try {
    await auth.api.signInEmail({
      body: parsed.data,
    });
    return { type: ActionResult.SUCCESS };
  } catch (error) {
    if (isAPIError(error)) {
      console.error('Login failed:', {
        message: error.message,
        status: error.status,
      });
      return { type: ActionResult.UNAUTHORIZED, message: error.message };
    }
    console.error('Unexpected login error:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An unexpected error occurred. Please try again.',
    };
  }
}
```

Notes:
- Better-auth APIError → `UNAUTHORIZED` (bad credentials / not signed in).
- Other throws → `UNEXPECTED`.
- `SUCCESS` carries no payload — the client does the redirect.

- [ ] **Step 5: Read the current `customer-login-form.tsx`**

The file is 121 lines. Relevant blocks: imports (1-14), hooks (17-27), `onSubmit` (29-61), button (116-118).

- [ ] **Step 6: Update `customer-login-form.tsx` imports**

Replace lines 1-14:

```tsx
'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { login } from '@/actions/auth-actions';
import { loginSchema, type LoginFormData } from '@/lib/schemas/auth-schema';
import {
  Field,
  FieldLabel,
  FieldError,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { useState } from 'react';
import { showErrorToast, showFormError } from '@/lib/utils/toast-utils';
```

Changes vs. current: drop `useTransition` import; add `showErrorToast`; add `useRouter` (was already imported — keep position).

- [ ] **Step 7: Replace the `useForm` + `useTransition` block**

Replace lines 17-27:

```tsx
  const { handleSubmit, control, setError, formState: { isSubmitting } } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: 'layaquejohnrey@gmail.com',
      password: 'johnrey123',
    },
  });

  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
```

`formState: { isSubmitting }` replaces `useTransition`. The hardcoded test `defaultValues` are preserved (out of scope; see "Out-of-scope flags").

- [ ] **Step 8: Rewrite `onSubmit` with outer try/catch + guard-style branches**

Replace lines 29-61:

```tsx
  const onSubmit = handleSubmit(async (data: LoginFormData) => {
    try {
      const result = await login(data);

      if (result.type === 'success') {
        router.push('/');
        router.refresh();
        return;
      }

      if (result.type === 'validation') {
        showFormError(result.message);
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (!Array.isArray(messages)) return;
          messages.forEach((message) => {
            setError(field as keyof LoginFormData, {
              message,
              type: 'server',
            });
          });
        });
        return;
      }

      if (result.type === 'unauthorized') {
        showErrorToast(result.message);
        return;
      }

      if (result.type === 'unexpected') {
        showErrorToast(result.message);
        return;
      }
    } catch (error) {
      // Reaches here only for browser/network failures (the action won't catch them).
      showErrorToast(error instanceof Error ? error.message : 'Login failed. Please try again.');
    }
  });
```

- [ ] **Step 9: Update the submit button**

Replace lines 116-118:

```tsx
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Logging in...' : 'Login as Customer'}
      </Button>
```

- [ ] **Step 10: Verify no orphan references in the form**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -nE "startTransition|useTransition|isPending|errors\.form|FormData" "app/(public)/auth/customer/_components/customer-login-form.tsx"
```

Expected: no output.

- [ ] **Step 11: Typecheck**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | head -10
```

Expected: zero errors. The action's new signature and the form's call site both use `LoginFormData` and `LoginFormState`.

- [ ] **Step 12: ESLint**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx eslint actions/auth-actions.ts "app/(public)/auth/customer/_components/customer-login-form.tsx"
```

Expected: zero errors.

- [ ] **Step 13: Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add actions/auth-actions.ts "app/(public)/auth/customer/_components/customer-login-form.tsx" && git commit -m "refactor(auth): migrate login action + customer-login-form to server-action-client-flow contract"
```

---

### Task 3: Migrate `signup()` action + `customer-signup-form.tsx` to the new contract

Same paired pattern as Task 2.

**Files:**
- Modify: `actions/auth-actions.ts` (only `signup()`)
- Modify: `app/(public)/auth/customer/_components/customer-signup-form.tsx`

- [ ] **Step 1: Read the current `signup()` (`auth-actions.ts` lines 25-128)**

Three return shapes today: validation (`{ errors: zodFieldErrors }`), "Failed to create user" (`{ errors: { form: [...] } }`), success (`{ message, success: true }`). Plus the inner `isAPIError` catch and the generic catch, both of which return `errors: { form: [...] }`.

- [ ] **Step 2: Update the `signup()`-related type imports**

Replace the legacy `SignupState` / `SignupErrors` imports (lines 13, 15) with:

```ts
import {
  signupSchema,
  type SignupFormData,
  type SignupFieldErrors,
  type SignupFormState,
} from '@/lib/schemas/auth-schema';
```

- [ ] **Step 3: Rewrite `signup()`**

Replace lines 25-128 with:

```ts
export async function signup(data: SignupFormData): Promise<SignupFormState> {
  const parsed = signupSchema.safeParse(data);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors as SignupFieldErrors,
    };
  }

  const { email, password, name, phone } = parsed.data;

  try {
    const userResult = await auth.api.signUpEmail({
      body: { email, password, name },
    });

    const user = userResult.user ?? (await prisma.user.findUnique({ where: { email } }));

    if (!user) {
      console.error('Signup: Better Auth returned no user');
      return {
        type: ActionResult.UNEXPECTED,
        message: 'Failed to create user. Please try again.',
      };
    }

    const profile = await createProfile(user.id, {
      fullName: name,
      email,
      phoneNumber: phone || '',
      profileStatus: ProfileStatus.ACTIVE,
    });

    const customersGroup = await prisma.group.findUnique({
      where: { slug: 'customers' },
    });

    if (customersGroup) {
      await prisma.userGroup.upsert({
        where: {
          userId_groupId: { userId: user.id, groupId: customersGroup.id },
        },
        update: {},
        create: { userId: user.id, groupId: customersGroup.id },
      });

      await prisma.profile.update({
        where: { uuid: profile.uuid },
        data: { groupId: customersGroup.id },
      });
    }

    return { type: ActionResult.SUCCESS };
  } catch (error) {
    if (isAPIError(error)) {
      console.error('Signup failed:', {
        message: error.message,
        status: error.status,
      });
      return { type: ActionResult.UNAUTHORIZED, message: error.message };
    }
    console.error('Unexpected signup error:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An unexpected error occurred. Please try again.',
    };
  }
}
```

Notes:
- Success → `{ type: SUCCESS }`. Client does the toast + reset + tab switch.
- "Failed to create user" → UNEXPECTED (runtime data race, not a credential issue).
- APIError → UNAUTHORIZED (Better Auth surfaces email-already-in-use / validation as APIError).
- Other → UNEXPECTED.

- [ ] **Step 4: Read the current `customer-signup-form.tsx`**

The file is 184 lines. Relevant: imports (1-18), `useForm` + `useTransition` + state (33-50), `onSubmit` (52-85), button (179-181).

- [ ] **Step 5: Update `customer-signup-form.tsx` imports**

Replace lines 1-18:

```tsx
"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signup } from "@/actions/auth-actions";
import { signupSchema, type SignupFormData } from "@/lib/schemas/auth-schema";
import {
  Field,
  FieldLabel,
  FieldError,
  FieldDescription,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useState } from "react";
import { showErrorToast, showFormError, showSuccessToast } from "@/lib/utils/toast-utils";
```

Changes vs. current: drop `useTransition` import; add `showErrorToast`.

- [ ] **Step 6: Replace the `useForm` + `useTransition` block**

Replace lines 33-50:

```tsx
  const {
    handleSubmit,
    control,
    setError,
    reset,
    formState: { isSubmitting },
  } = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      email: "",
      password: "",
      name: "",
      phone: "",
    },
  });

  const [showPassword, setShowPassword] = useState(false);
```

`formState: { isSubmitting }` replaces `useTransition`. The unused `errors` destructure is dropped (validation errors come via `setError`, not direct reads).

- [ ] **Step 7: Rewrite `onSubmit`**

Replace lines 52-85:

```tsx
  const onSubmit = handleSubmit(async (data: SignupFormData) => {
    try {
      const result = await signup(data);

      if (result.type === 'success') {
        showSuccessToast('Account created. Please sign in.');
        reset();
        onSignupSuccess();
        return;
      }

      if (result.type === 'validation') {
        showFormError(result.message);
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (!Array.isArray(messages)) return;
          messages.forEach((message) => {
            setError(field as keyof SignupFormData, {
              message,
              type: 'server',
            });
          });
        });
        return;
      }

      if (result.type === 'unauthorized') {
        showErrorToast(result.message);
        return;
      }

      if (result.type === 'unexpected') {
        showErrorToast(result.message);
        return;
      }
    } catch (error) {
      showErrorToast(error instanceof Error ? error.message : 'Signup failed. Please try again.');
    }
  });
```

- [ ] **Step 8: Update the submit button**

Replace lines 179-181:

```tsx
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? "Creating account..." : "Create Account"}
      </Button>
```

- [ ] **Step 9: Verify no orphan references in the signup form**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -nE "startTransition|useTransition|isPending|errors\.form|FormData" "app/(public)/auth/customer/_components/customer-signup-form.tsx"
```

Expected: no output.

- [ ] **Step 10: Typecheck**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | head -10
```

Expected: zero errors.

- [ ] **Step 11: ESLint**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx eslint actions/auth-actions.ts "app/(public)/auth/customer/_components/customer-signup-form.tsx"
```

Expected: zero errors.

- [ ] **Step 12: Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add actions/auth-actions.ts "app/(public)/auth/customer/_components/customer-signup-form.tsx" && git commit -m "refactor(auth): migrate signup action + customer-signup-form to server-action-client-flow contract"
```

---

### Task 4: Remove legacy flat types from `lib/schemas/auth-schema.ts`

**Files:**
- Modify: `lib/schemas/auth-schema.ts`

- [ ] **Step 1: Audit no consumers remain**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rnE "\b(LoginState|SignupState|LoginErrors|SignupErrors)\b" app/ actions/ lib/ services/ data/ 2>/dev/null
```

Expected: matches only inside `lib/schemas/auth-schema.ts` (the legacy block we're about to delete). Zero matches elsewhere.

- [ ] **Step 2: Delete the legacy type block**

In `lib/schemas/auth-schema.ts`, remove this block:

```ts
// ─── Legacy types — kept in this task only; removed in Task 4 ───
export type LoginErrors = keyof LoginFormData | 'form';
export type SignupErrors = keyof SignupFormData | 'form';
export type LoginState = {
  errors?: Partial<Record<LoginErrors, string[]>>;
  message?: string;
  success?: boolean;
} | null;
export type SignupState = {
  errors?: Partial<Record<SignupErrors, string[]>>;
  message?: string;
  success?: boolean;
} | null;
```

- [ ] **Step 3: Verify file shape**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -nE "^export" lib/schemas/auth-schema.ts
```

Expected: 9 exports — `loginSchema`, `signupSchema`, `LoginFormData`, `SignupFormData`, `LoginFieldErrors`, `SignupFieldErrors`, `LoginFormState`, `SignupFormState`, `AuthFormState`. No `LoginState` / `SignupState` / `LoginErrors` / `SignupErrors`.

- [ ] **Step 4: Typecheck**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit 2>&1 | head -10
```

Expected: zero errors.

- [ ] **Step 5: Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add lib/schemas/auth-schema.ts && git commit -m "refactor(data): remove legacy LoginState/SignupState flat types — auth is on discriminated union"
```

---

### Task 5: Append `code-format.md` rule #14

**Files:**
- Modify: `docs/notes/code-format.md`

- [ ] **Step 1: Read `docs/notes/code-format.md` end (lines 350-388)**

Confirm rule #13 ends with its `### Reference` paragraph, followed by `# Overall Philosophy`. Insert rule #14 between.

- [ ] **Step 2: Append rule #14**

Insert this block immediately after rule #13's closing `### Reference` paragraph, before `# Overall Philosophy`:

```markdown
---

## 14. React Hook Form — Use `formState.isSubmitting`, Not `useTransition`

### Rule

For forms built with `react-hook-form`, drive the submit-pending UI (button disabled state, loading label, spinner) from `useForm`'s `formState.isSubmitting`. Do not wrap the submit handler in `startTransition`, and do not pair `useTransition` with RHF just to read `isPending`.

`handleSubmit` already toggles `isSubmitting` for the entire async lifetime of the inner handler (validation → submission → resolution). Layering React's `useTransition` on top produces two sources of truth that flicker out of sync.

### ❌ Don't — `useTransition` wrapping the RHF submit

```tsx
const [isPending, startTransition] = useTransition();

const onSubmit = handleSubmit(async (data) => {
  startTransition(async () => {
    const result = await login(data);
    /* ... */
  });
});

return <Button disabled={isPending}>{isPending ? 'Logging in...' : 'Login'}</Button>;
```

### ✅ Do — destructure `isSubmitting` from RHF

```tsx
const { handleSubmit, formState: { isSubmitting } } = useForm<LoginFormData>({ /* ... */ });

const onSubmit = handleSubmit(async (data) => {
  const result = await login(data);
  /* ... */
});

return <Button disabled={isSubmitting}>{isSubmitting ? 'Logging in...' : 'Login'}</Button>;
```

### Why

- **Single source of truth.** RHF's `formState.isSubmitting` covers validation, server action, and error mapping with one boolean.
- **No flicker.** Mixing `isPending` and `isSubmitting` flips them at different points (transition vs. handler resolve), causing brief UI desync on errors.
- **Less indirection.** One async body, no `startTransition(async () => { ... })` shell to wrap.
- **Already imported.** RHF is the form library; pulling loading state from React's transition hook adds a dependency the form already covers.

### Applies to

All client components using `useForm` from `react-hook-form`.

### Reference

First applied at `app/(public)/auth/customer/_components/customer-login-form.tsx` and `customer-signup-form.tsx` (Tasks 2 and 3 of the 2026-08-16 auth-flow migration plan).
```

- [ ] **Step 3: Verify rule numbering**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -nE "^## [0-9]+\." docs/notes/code-format.md
```

Expected: rules 1 through 14, no gaps, no duplicates.

- [ ] **Step 4: Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add docs/notes/code-format.md && git commit -m "docs(notes): add rule #14 — use RHF isSubmitting instead of useTransition"
```

---

### Task 6: Final verification

- [ ] **Step 1: Full typecheck**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 2: Confirm no orphan references across the tree**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rnE "\b(LoginState|SignupState|LoginErrors|SignupErrors)\b" app/ actions/ lib/ services/ data/ 2>/dev/null
```

Expected: zero output (all legacy types deleted).

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rnE "startTransition|useTransition" "app/(public)/auth/customer/" actions/auth-actions.ts
```

Expected: zero output (`useTransition` dropped from auth flow).

- [ ] **Step 3: ESLint on all touched files**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx eslint lib/schemas/auth-schema.ts actions/auth-actions.ts "app/(public)/auth/customer/_components/customer-login-form.tsx" "app/(public)/auth/customer/_components/customer-signup-form.tsx"
```

Expected: zero errors.

- [ ] **Step 4: Build (if time permits)**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npm run build 2>&1 | tail -20
```

Expected: build succeeds.

- [ ] **Step 5: Review commit log**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git log --oneline -5
```

Expected: 5 new commits matching Tasks 1-5's commit messages.

---

## Hard rules

- Tasks 1 → 2 → 3 → 4 → 5 → 6 in order. Each leaves the working tree clean (typecheck + lint pass).
- Tasks 2 and 3 are paired (action + form change in the same commit) — splitting them breaks typecheck.
- Task 4 must run after Tasks 2 and 3 — removing legacy types before consumers migrate would break the build.
- Task 5 is independent of the schema/action/form refactor; could be reordered, but rule #14 documents the pattern AS APPLIED, so it goes after the code changes.
- No behavior change for the happy path. Login still redirects to `/` + refreshes. Signup still toasts + resets + switches tab.

---

## Self-Review (against this plan)

**1. Spec coverage:**

`server-action-client-flow.md` rules vs. tasks:

| Doc rule | Task |
|---|---|
| §1 Discriminated union schema | Task 1 (additive), Task 4 (cleanup) |
| §2 Server action returns 5 branches | Task 2 (login), Task 3 (signup) |
| §3 Client uses guard-style branches | Task 2 (login form), Task 3 (signup form) |
| §3 Outer try/catch around `await action(...)` | Task 2 Step 8, Task 3 Step 7 |
| §3 `showFormError` + `setError` per field | Task 2 Step 8, Task 3 Step 7 |
| §3 `showErrorToast` for generic branches | Task 2 Step 6 imports + Step 8 branches; Task 3 same |
| §4 Anti-patterns (don't `throw new Error` from action) | Tasks 2/3 keep `isAPIError` → UNAUTHORIZED |
| §4 Anti-patterns (don't `instanceof` on client) | Tasks 2/3 don't `instanceof`; outer catch is for browser failures only |
| §4 Anti-patterns (don't auto-redirect on unauthorized) | Auth page IS the auth surface — `showErrorToast` is correct |
| §4 Anti-patterns (don't skip outer try/catch) | Tasks 2/3 add it |
| §4 Anti-patterns (don't import `sonner` directly) | Tasks 2/3 import from `toast-utils` only |

Plus the original `useTransition` → `isSubmitting` swap from the prior draft:
- Tasks 2 + 3 remove `useTransition` and use `formState.isSubmitting`.
- Task 5 documents the pattern.

**2. Placeholder scan:** No "TBD" markers. Every code block shows the exact replacement text. The don't/do/why template mirrors rule #13.

**3. Type consistency:**

- `LoginFormState = BaseActionResult<LoginFieldErrors>` — Task 1.
- `SignupFormState = BaseActionResult<SignupFieldErrors>` — Task 1.
- `login(data: LoginFormData): Promise<LoginFormState>` — Task 2 (matches Task 1 types).
- `signup(data: SignupFormData): Promise<SignupFormState>` — Task 3 (matches Task 1 types).
- Form branches (`if (result.type === 'success')` etc.) — Tasks 2/3 — match the discriminator strings from `ActionResult` (`'success'`, `'validation'`, `'unauthorized'`, `'unexpected'`).
- `setError(field as keyof LoginFormData, ...)` — Task 2 — types match.
- `setError(field as keyof SignupFormData, ...)` — Task 3 — types match.

---

## Risks & Mitigations

| Risk | Mitigation |
| --- | --- |
| `BaseActionResult<T>` includes `FORBIDDEN` and `CONFLICT` branches auth doesn't use | The client narrows by `result.type`; unmatched branches fall through to `return` (no-op). Guard-style (no `switch` / `never` assert) means unused branches are silent. Acceptable; a future rule can require exhaustiveness. |
| Hardcoded `defaultValues` (`'layaquejohnrey@gmail.com'`) in `customer-login-form.tsx` | Out of scope. Flagged for a follow-up plan; explicitly preserved in Task 2 Step 7. |
| `ActionResult` import added to `actions/auth-actions.ts` but file already imports many things | Task 2 Step 2 lists the new import explicitly. |
| Forgetting the `import { ActionResult }` line in `auth-actions.ts` | Task 2 Step 2 calls it out; Task 2 Step 11 typecheck fails with "Cannot find name 'ActionResult'" if missing. |
| `customer-signup-form.tsx` previously destructured `errors` from `formState` but never used it | Task 3 Step 6 removes that destructure. Task 3 Step 9 verifies no orphan `errors.` reads remain. |
| `LoginState \| SignupState` (legacy) is referenced anywhere we missed | Task 4 Step 1 audits the whole tree before deleting. Grep covers `app/`, `actions/`, `lib/`, `services/`, `data/`. |
| Better Auth's `signUpEmail` returns `{ user: User \| null }` and may return null on some success paths | Task 3 Step 3 handles `null` user by returning UNEXPECTED. Same behavior as the current `errors.form: ['Failed to create user']` path. |

---

## Out-of-scope flags (for follow-up plans)

These were noticed during planning but not addressed:

1. **`customer-login-form.tsx` has hardcoded `defaultValues: { email: 'layaquejohnrey@gmail.com', password: 'johnrey123' }`** — looks like dev test data leaked into the dev branch. Strip before any non-dev deploy.
2. **`customer-signup-form.tsx` previously destructured `errors` from `formState` but never read it** — Task 3 Step 6 cleans this up incidentally.
3. **`lib/auth.ts` config** — `autoSignIn: false` means sign-up always routes through the login tab (see `customer-auth-tabs.tsx:23`). Documented behavior; not part of this migration.
4. **`/forbidden` route** — the discriminated union has a `FORBIDDEN` branch that auth doesn't use. If a future "Forbidden" case appears (e.g., admin promotion rejected), the branch is already representable.