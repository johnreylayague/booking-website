# Typed Auth Errors Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace `Record<string, string[]>` in `AuthFormState` with schema-derived types for compile-time error key safety in `signup` and `login` actions.

**Architecture:** Derive error key unions from `LoginFormData` and `SignupFormData` using `keyof`. Create separate `LoginState` and `SignupState` types so each action returns its own typed state. `AuthFormState` becomes a union of both for shared usage.

**Tech Stack:** TypeScript, Zod

---

## File Map

| File | Responsibility |
|------|----------------|
| `lib/schemas/auth-schema.ts` | Define `LoginErrors`, `SignupErrors`, `LoginState`, `SignupState` types. Remove `formErrors`. Keep `AuthFormState` as union. |
| `lib/actions/auth-actions.ts` | Update `signup` return type to `SignupState`. Update `login` return type to `LoginState`. |
| `app/(public)/auth/_components/signup-form.tsx` | Remove `formErrors` reference — use only `errors.form`. |
| `app/(public)/auth/_components/login-form.tsx` | Remove `formErrors` reference — use only `errors.form`. |

---

## Tasks

### Task 1: Update `lib/schemas/auth-schema.ts` and forms

**Files:**
- Modify: `lib/schemas/auth-schema.ts`
- Modify: `app/(public)/auth/_components/signup-form.tsx`
- Modify: `app/(public)/auth/_components/login-form.tsx`

- [ ] **Step 1: Add derived error key types**

After `SignupFormData` type definition, add:

```ts
// Derive error keys from schema fields + 'form' for general errors
export type LoginErrors = keyof LoginFormData | 'form';
export type SignupErrors = keyof SignupFormData | 'form';
```

- [ ] **Step 2: Replace `AuthFormState` with separate state types**

Replace the existing `AuthFormState` definition:

```ts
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

// Union for shared usage
export type AuthFormState = LoginState | SignupState;
```

- [ ] **Step 3: Fix form references to `formErrors`**

In both `signup-form.tsx` and `login-form.tsx`, update the form error check:

```ts
// Before (broken - formErrors no longer exists in type):
if (result?.errors?.form || result?.formErrors) {
  const msgs = result.errors?.form || result.formErrors;

// After (correct - use only errors.form):
if (result?.errors?.form) {
  const msgs = result.errors?.form;
```

- [ ] **Step 4: Run type check**

Run: `npx tsc --noEmit`
Expected: No errors in auth files (`auth-schema.ts`, `auth-actions.ts`, `signup-form.tsx`, `login-form.tsx`)

- [ ] **Step 5: Commit**

```bash
git add lib/schemas/auth-schema.ts app/(public)/auth/_components/signup-form.tsx app/(public)/auth/_components/login-form.tsx
git commit -m "feat(auth): add typed error keys and separate state types"
```

---

### Task 2: Update `lib/actions/auth-actions.ts`

**Files:**
- Modify: `lib/actions/auth-actions.ts`

- [ ] **Step 1: Update `signup` return type**

In `auth-actions.ts`, change the `signup` function signature:

```ts
export async function signup(formData: FormData): Promise<SignupState>
```

- [ ] **Step 2: Update `login` return type**

In `auth-actions.ts`, change the `login` function signature:

```ts
export async function login(formData: FormData): Promise<LoginState>
```

- [ ] **Step 3: Run type check**

Run: `npx tsc --noEmit`
Expected: No errors in `lib/actions/auth-actions.ts` and no errors in `app/(public)/auth/_components/signup-form.tsx` or `login-form.tsx`

- [ ] **Step 4: Commit**

```bash
git add lib/actions/auth-actions.ts
git commit -m "feat(auth): use typed state returns in signup and login"
```

---

## Verification

After all tasks:
- `npx tsc --noEmit` passes with no errors in auth files
- Both forms (`signup-form.tsx`, `login-form.tsx`) compile cleanly — `result.errors.form` is now typed
- `Object.entries(result.errors)` iterates correctly typed keys

## Spec Coverage

| Spec Requirement | Task |
|-----------------|------|
| Derive error keys from schema fields | Task 1 |
| Separate `LoginState` / `SignupState` | Task 1 |
| Remove `formErrors` | Task 1 |
| `AuthFormState` as union | Task 1 |
| `signup` returns `SignupState` | Task 2 |
| `login` returns `LoginState` | Task 2 |
