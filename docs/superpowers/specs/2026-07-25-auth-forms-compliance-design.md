# Auth Forms Compliance Design

## Goal

Audit and fix deviations from documented patterns in `login-form.tsx` and `signup-form.tsx` to align with `05-frontend-conventions.md` and `03-developer-guide.md`.

## Issues Found

| File | Issue |
|------|-------|
| `login-form.tsx` | Hardcoded test defaults (`email: 'test@gmail.com'`, `password: 'test@123'`) — should be empty strings |
| `login-form.tsx` | Missing `aria-invalid={fieldState.invalid}` on Input components |
| `signup-form.tsx` | Missing `aria-invalid={fieldState.invalid}` on Input components |
| `signup-form.tsx` | Inconsistent quote style (double quotes vs project standard of single quotes) |

## Changes

### 1. Remove hardcoded defaults from LoginForm

**File:** `app/(main)/auth/_components/login-form.tsx`

Remove test credentials from `defaultValues`:

```typescript
// Before
defaultValues: {
  email: 'test@gmail.com',
  password: 'test@123',
},

// After
defaultValues: {
  email: '',
  password: '',
},
```

### 2. Add aria-invalid to all Input components

**Files:** `login-form.tsx`, `signup-form.tsx`

Add `aria-invalid={fieldState.invalid}` to each Input per `05-frontend-conventions.md`:

```typescript
<Input
  {...field}
  value={field.value}
  id={field.name}
  type="email"
  placeholder="email@example.com"
  autoComplete="email"
  aria-invalid={fieldState.invalid}  // Add this
/>
```

Affected fields:
- LoginForm: email, password
- SignupForm: name, email, phone, password

### 3. Normalize quote style in SignupForm

Convert double quotes to single quotes to match project style.

## Files to modify

- `app/(main)/auth/_components/login-form.tsx`
- `app/(main)/auth/_components/signup-form.tsx`
