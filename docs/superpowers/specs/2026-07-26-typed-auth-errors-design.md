# Typed Auth Errors Design

**Date:** 2026-07-26
**Status:** Approved

## Goal

Replace `Record<string, string[]>` in `AuthFormState` with types derived from the schema fields, giving compile-time safety on error keys in `signup` and `login` actions.

---

## Problem

`AuthFormState` currently uses `Record<string, string[]>` for errors:

```ts
type AuthFormState = {
  errors?: Record<string, string[]>;
  formErrors?: string[];
  message?: string;
  success?: boolean;
} | null;
```

This allows any arbitrary string key — misspelling an error key like `errors.emial` would not cause a TypeScript error. Both `signup` and `login` share this type, even though they have different valid error keys.

---

## Design

### Type Definitions

**`lib/schemas/auth-schema.ts`**

```ts
import { z } from "zod";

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

// Derive error keys from schema fields + 'form' for general errors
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

// Union for shared usage
export type AuthFormState = LoginState | SignupState;
```

### Action Return Types

**`lib/actions/auth-actions.ts`**

```ts
export async function signup(formData: FormData): Promise<SignupState>
export async function login(formData: FormData): Promise<LoginState>
```

### Changes Summary

| File | Change |
|------|--------|
| `lib/schemas/auth-schema.ts` | Add `LoginErrors`, `SignupErrors`, `LoginState`, `SignupState` types. Remove `formErrors`. Export `AuthFormState` as union. |
| `lib/actions/auth-actions.ts` | Update `signup` return type to `SignupState`. Update `login` return type to `LoginState`. |
| `app/(public)/auth/_components/signup-form.tsx` | No changes needed. |
| `app/(public)/auth/_components/login-form.tsx` | No changes needed. |

### Type Safety Achieved

| Action | Valid Error Keys |
|--------|-----------------|
| `signup` | `email`, `password`, `name`, `phone`, `form` |
| `login` | `email`, `password`, `form` |

Misspelling an error key (e.g., `errors.emial`) now causes a TypeScript compile error.

---

## Decisions

- **`formErrors` removed** — was unused in both forms, not derived from any schema
- **Separate `LoginState` / `SignupState`** — chosen over unified `AuthFormState` because each action has different valid error keys. More precise, more type-safe.
- **`AuthFormState` kept as union** — available for consumers that accept either state (e.g., shared middleware), but actions return their specific types.

---

## Files

- `lib/schemas/auth-schema.ts`
- `lib/actions/auth-actions.ts`
