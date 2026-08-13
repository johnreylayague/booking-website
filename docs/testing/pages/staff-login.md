# Staff Login Page

**URL:** `/auth/staff/login`

**Purpose:** Staff user authentication.

## Elements

| Element | Selector |
|---------|----------|
| Email input | `input[name="email"]` |
| Password input | `input[name="password"]` |
| Submit button | `button:has-text(/sign in/i)` |

## Available Actions

1. **Login** — fill credentials, submit → redirect to `/staff`

## Navigation

- **From:** Clicking any `/staff/*` link when unauthenticated
- **Success:** `/staff`
- **Failure:** Error displayed

## Expected

- Form visible with email/password inputs
- Submit redirects to `/staff` on success

## Validation Checklist

- [ ] Page loads with form
- [ ] Login with valid staff credentials redirects to `/staff`
- [ ] Login with invalid credentials shows error
- [ ] No console errors
