# Admin Login Page

**URL:** `/auth/admin/login`

**Purpose:** Admin user authentication.

## Elements

| Element | Selector |
|---------|----------|
| Email input | `input[name="email"]` |
| Password input | `input[name="password"]` |
| Submit button | `button:has-text(/sign in/i)` |

## Available Actions

1. **Login** — fill credentials, submit → redirect to `/admin`

## Navigation

- **From:** Clicking any `/admin/*` link when unauthenticated
- **Success:** `/admin` (admin dashboard)
- **Failure:** Error displayed (toast or field error)

## Expected

- Form visible with email/password inputs
- Submit redirects to `/admin` on success
- Invalid credentials show error

## Validation Checklist

- [ ] Page loads with form
- [ ] Login with valid admin credentials redirects to `/admin`
- [ ] Login with invalid credentials shows error
- [ ] No console errors
