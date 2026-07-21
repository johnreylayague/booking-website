# Authentication: Pure Server Actions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Simplify the auth page to use pure server actions by removing the redundant `clientSignIn()` fetch call.

**Architecture:** The auth page already uses server actions correctly. The redundant `clientSignIn()` fetch call after the server action is unnecessary since Better Auth's `auth.api.signInEmail()` already sets the session cookie. We remove the redundant call.

**Tech Stack:** Next.js 16, React Hook Form, Better Auth, Server Actions

---

## File Structure

Only one file changes:

| File | Change |
|------|--------|
| `app/(main)/auth/page.tsx` | Remove `clientSignIn()` fetch, simplify form handlers |

---

## Tasks

### Task 1: Remove `clientSignIn()` and simplify LoginForm

**Files:**
- Modify: `app/(main)/auth/page.tsx`

- [ ] **Step 1: Remove `clientSignIn()` function**

Delete lines 17-29 (the entire `clientSignIn` function):
```typescript
// DELETE THIS FUNCTION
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

- [ ] **Step 2: Remove `useSearchParams` import**

Line 6 currently has:
```typescript
import { useRouter, useSearchParams } from "next/navigation";
```
Change to:
```typescript
import { useRouter } from "next/navigation";
```

- [ ] **Step 3: Remove redirect variable from AuthPage**

Line 270-271 currently has:
```typescript
export default function AuthPage() {
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/";
```
Change to:
```typescript
export default function AuthPage() {
  // No searchParams needed for pure server action flow
```

- [ ] **Step 4: Simplify LoginForm.onSubmit**

Find the `onSubmit` handler in `LoginForm` (around line 44-81). Remove the entire try/catch block that calls `clientSignIn()`. The current code:

```typescript
// Sign in client-side to set session cookie
try {
  await clientSignIn(data.email, data.password);
} catch {
  showFormError("Failed to sign in");
  return;
}

await new Promise((r) => setTimeout(r, 500));
router.push("/");
```

Should become simply:
```typescript
router.push("/");
```

The full simplified `LoginForm.onSubmit` should be:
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

- [ ] **Step 5: Verify LoginForm compiles**

Run: `npx tsc --noEmit app/(main)/auth/page.tsx 2>&1 | head -30`
Expected: No errors related to `clientSignIn` or `useSearchParams`

---

### Task 2: Simplify SignupForm

**Files:**
- Modify: `app/(main)/auth/page.tsx`

- [ ] **Step 1: Simplify SignupForm.onSubmit**

Find the `onSubmit` handler in `SignupForm` (around line 149-187). Remove the entire try/catch block that calls `clientSignIn()`. The current code:

```typescript
// Sign in client-side to set session cookie
try {
  await clientSignIn(data.email, data.password);
} catch {
  showFormError("Failed to sign in after account creation");
  return;
}

// Wait a tick for the cookie to be set in the browser
await new Promise((r) => setTimeout(r, 500));
router.push("/");
```

Should become simply:
```typescript
router.push("/");
```

The full simplified `SignupForm.onSubmit` should be:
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

- [ ] **Step 2: Verify SignupForm compiles**

Run: `npx tsc --noEmit app/(main)/auth/page.tsx 2>&1 | head -30`
Expected: No errors

---

### Task 3: Verify and Test

**Files:**
- Modify: `app/(main)/auth/page.tsx`

- [ ] **Step 1: Run lint check**

Run: `npm run lint -- app/(main)/auth/page.tsx 2>&1`
Expected: No errors

- [ ] **Step 2: Build check**

Run: `npm run build 2>&1 | tail -50`
Expected: Build succeeds with no errors about auth page

- [ ] **Step 3: Commit**

Run:
```bash
git add app/(main)/auth/page.tsx
git commit -m "refactor(auth): remove redundant clientSignIn fetch call

Server action already sets session cookie via Better Auth.
No longer need extra client-side fetch after login/signup."
```

---

## Verification Checklist

- [ ] Login with correct credentials redirects to "/"
- [ ] Login with wrong password shows error on email field
- [ ] Signup with existing email shows error on email field
- [ ] Signup creates account and redirects to "/"
- [ ] Network tab shows NO fetch calls during auth (only initial page load)
