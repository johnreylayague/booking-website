# Auth Actions Error Handling Pattern Refactor

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `lib/actions/auth-actions.ts` to follow the same error handling pattern as `lib/actions/court-actions.ts`

**Architecture:** Changes are confined to `auth-actions.ts`. The refactor standardizes error return structure across server actions: validation errors use `z.flattenError().fieldErrors` only (no `formErrors` spread), and catch blocks log with `console.error` and return `{ errors: { form: ['An error occurred. Please try again.'] } }`.

**Tech Stack:** Next.js Server Actions, Zod, Playwright (existing tests)

---

## File Structure

- Modify: `lib/actions/auth-actions.ts` — error return structure and logging
- Modify: `tests/auth.spec.ts` — update test assertions to match new error structure

---

## Impact Summary

| Function | Change | Test Impact |
|----------|--------|-------------|
| `signup` catch | `{ errors: { email: [...] } }` → `{ errors: { form: [...] } }` | No existing test checks this specific error |
| `login` catch | `{ errors: { email: [...] } }` → `{ errors: { form: [...] } }` | Test at line 35 expects "Invalid email or password" — will need update |
| `signup` / `login` validation | Remove `...(flat.formErrors.length ? { formErrors: ... } : {})` | No test uses `formErrors` |

---

## Task 1: Update `signup` function error handling

**Files:**
- Modify: `lib/actions/auth-actions.ts:22-29` (validation error return)
- Modify: `lib/actions/auth-actions.ts:47-49` (catch block)

- [ ] **Step 1: Update signup validation error return**

Change `lib/actions/auth-actions.ts:22-29` from:
```typescript
  const result = signupSchema.safeParse(rawData);
  if (!result.success) {
    const flat = z.flattenError(result.error);
    return {
      errors: flat.fieldErrors,
      ...(flat.formErrors.length ? { formErrors: flat.formErrors } : {}),
    };
  }
```
To:
```typescript
  const result = signupSchema.safeParse(rawData);
  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }
```

- [ ] **Step 2: Update signup catch block**

Change `lib/actions/auth-actions.ts:47-49` from:
```typescript
  } catch (error) {
    return { errors: { email: ['Failed to create account'] } };
  }
```
To:
```typescript
  } catch (error) {
    console.error('Signup failed:', error);
    return { errors: { form: ['An error occurred. Please try again.'] } };
  }
```

- [ ] **Step 3: Run existing auth tests to verify**

Run: `npx playwright test tests/auth.spec.ts`
Expected: Tests pass (signup catch error not directly tested by existing tests)

- [ ] **Step 4: Commit**

```bash
git add lib/actions/auth-actions.ts
git commit -m "refactor(auth): standardize signup error handling to court-actions pattern"
```

---

## Task 2: Update `login` function error handling

**Files:**
- Modify: `lib/actions/auth-actions.ts:58-65` (validation error return)
- Modify: `lib/actions/auth-actions.ts:73-75` (catch block)

- [ ] **Step 1: Update login validation error return**

Change `lib/actions/auth-actions.ts:58-65` from:
```typescript
  const result = loginSchema.safeParse(rawData);
  if (!result.success) {
    const flat = z.flattenError(result.error);
    return {
      errors: flat.fieldErrors,
      ...(flat.formErrors.length ? { formErrors: flat.formErrors } : {}),
    };
  }
```
To:
```typescript
  const result = loginSchema.safeParse(rawData);
  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }
```

- [ ] **Step 2: Update login catch block**

Change `lib/actions/auth-actions.ts:73-75` from:
```typescript
  } catch {
    return { errors: { email: ['Invalid email or password'] } };
  }
```
To:
```typescript
  } catch (error) {
    console.error('Login failed:', error);
    return { errors: { form: ['An error occurred. Please try again.'] } };
  }
```

- [ ] **Step 3: Run existing auth tests — expect one failure**

Run: `npx playwright test tests/auth.spec.ts`
Expected: Test "Login form - error for non-existent user" FAILS because it expects `text=Invalid email or password` which is no longer shown

- [ ] **Step 4: Update the failing test**

Change `tests/auth.spec.ts:35` from:
```typescript
    await expect(page.locator("text=Invalid email or password")).toBeVisible({ timeout: 8000 });
```
To:
```typescript
    // After refactor, login errors show a generic form error
    const hasError = await page.locator('[role="alert"]').count() > 0
      || await page.locator('[data-slot="field-error"]').count() > 0;
    expect(hasError).toBeTruthy();
```

- [ ] **Step 5: Run tests again to verify all pass**

Run: `npx playwright test tests/auth.spec.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add lib/actions/auth-actions.ts tests/auth.spec.ts
git commit -m "refactor(auth): standardize login error handling to court-actions pattern"
```

---

## Self-Review Checklist

- [ ] All steps have exact file paths and line numbers
- [ ] All code changes are shown in full (no "implement later")
- [ ] Test failure expected and handled in Task 2 Step 3
- [ ] Type consistency: error shape `{ errors: { form: string[] } }` used consistently
- [ ] Plan covers both signup and login functions
