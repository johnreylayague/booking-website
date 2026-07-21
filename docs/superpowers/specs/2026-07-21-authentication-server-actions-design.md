# Authentication: Pure Server Actions Design

**Date:** 2026-07-21
**Status:** DRAFT
**Stack:** Next.js 16 + Better Auth + Server Actions

---

## Overview

Simplify the authentication flow to pure server actions by removing the redundant `clientSignIn()` fetch call. Better Auth's server action already sets the session cookie — the extra client-side fetch is unnecessary and should be removed.

---

## Current State

The auth page (`app/(main)/auth/page.tsx`) already uses React Hook Form with server actions (`login`, `signup` from `lib/actions/auth-actions.ts`). However, it contains a redundant pattern:

```
Form Submit → Server Action → clientSignIn() fetch → router.push()
```

Where `clientSignIn()` is:
```typescript
async function clientSignIn(email: string, password: string): Promise<void> {
  const baseURL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const response = await fetch(`${baseURL}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
    credentials: "include",
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Sign-in failed");
  }
}
```

This is called after the server action succeeds, which is **redundant** — `auth.api.signInEmail()` inside the server action already creates the session and sets the cookie.

---

## Target State

```
Form Submit → Server Action (handles validation + auth + session) → router.push()
```

No extra fetch calls. The server action returns success → client redirects.

---

## Changes

### 1. `app/(main)/auth/page.tsx`

**Remove:**
- `clientSignIn()` function (lines 17-29)
- `useSearchParams` import (no longer needed for redirect param handling in forms)
- The try/catch block calling `clientSignIn()` after server action
- The artificial 500ms delay (`await new Promise((r) => setTimeout(r, 500))`)

**Simplify `LoginForm.onSubmit`:**
```typescript
const onSubmit = handleSubmit(async (data: LoginFormData) => {
  startTransition(async () => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined) formData.set(key, value);
    });

    const result = await login(formData);

    if (result?.errors?.form || result?.formErrors) {
      const msgs = result.errors?.form || result.formErrors;
      if (msgs?.length) showFormError(msgs.join(" "));
      return;
    }

    if (result?.errors) {
      Object.entries(result.errors).forEach(([field, messages]) => {
        if (Array.isArray(messages)) {
          messages.forEach((message) => {
            setError(field as keyof LoginFormData, { message, type: "server" });
          });
        }
      });
      return;
    }

    router.push("/");
  });
});
```

**Simplify `SignupForm.onSubmit`:**
```typescript
const onSubmit = handleSubmit(async (data: SignupFormData) => {
  startTransition(async () => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined) formData.set(key, value);
    });

    const result = await signup(formData);

    if (result?.errors?.form || result?.formErrors) {
      const msgs = result.errors?.form || result.formErrors;
      if (msgs?.length) showFormError(msgs.join(" "));
      return;
    }

    if (result?.errors) {
      Object.entries(result.errors).forEach(([field, messages]) => {
        if (Array.isArray(messages)) {
          messages.forEach((message) => {
            setError(field as keyof SignupFormData, { message, type: "server" });
          });
        }
      });
      return;
    }

    router.push("/");
  });
});
```

### 2. `lib/actions/auth-actions.ts` — No Changes Needed

The server actions are already correctly implemented:
- `login(formData)` → `auth.api.signInEmail()` → sets session cookie → returns result
- `signup(formData)` → creates profile → `auth.api.signInEmail()` → sets session cookie → returns result

---

## Data Flow

### Login
```
Form Submit (email + password)
  └─ startTransition → login(formData)
       └─ loginSchema.safeParse()
            └─ auth.api.signInEmail({ body: { email, password }, headers })
                 └─ Session cookie set (HTTP-only)
                      └─ { success: true } returned
                           └─ router.push("/")
```

### Signup
```
Form Submit (name + email + phone + password)
  └─ startTransition → signup(formData)
       └─ signupSchema.safeParse()
            └─ prisma.profile.findUnique({ where: { email } })
                 └─ bcrypt.hash(password, 12)
                      └─ prisma.profile.create()
                           └─ auth.api.signInEmail({ body: { email, password }, headers })
                                └─ Session cookie set
                                     └─ { success: true } returned
                                          └─ router.push("/")
```

---

## Error Handling

| Scenario | Server Action Returns | Client Handles |
|----------|---------------------|---------------|
| Validation failure | `{ errors: { field: [...] } }` | `setError()` per field |
| Email already exists (signup) | `{ errors: { email: ["Email already exists"] } }` | `setError()` on email field |
| Invalid credentials (login) | `{ errors: { email: ["Invalid email or password"] } }` | `setError()` on email field |
| Better Auth internal error | Throws → caught in server action | `{ errors: { form: ["..."] } }` via `showFormError()` |

---

## Files Changed

| File | Change |
|------|--------|
| `app/(main)/auth/page.tsx` | Remove `clientSignIn()`, simplify form handlers |

---

## Verification

- [ ] Login with correct credentials redirects to "/"
- [ ] Login with wrong password shows error on email field
- [ ] Signup with existing email shows error on email field
- [ ] Signup creates account and redirects to "/"
- [ ] No fetch calls made during auth (network tab shows only initial page load)
