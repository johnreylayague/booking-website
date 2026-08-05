# Customer Auth Page

**URL:** `/auth`

**Purpose:** Customer login and signup (tabbed interface).

## Elements

### Login Tab (default)

| Element | Selector |
|---------|----------|
| Heading | `h1:has-text('Welcome')` |
| Email input | `input[name="email"]` |
| Password input | `input[name="password"]` |
| Submit button | `button[type="submit"]` |
| Sign Up tab | `button:has-text('Sign Up')` |

### Sign Up Tab

| Element | Selector |
|---------|----------|
| Name input | `input[name="name"]` |
| Email input | `input[name="email"]` |
| Password input | `input[name="password"]` |
| Phone input | `#signup-phone` |
| Phone helper text | `text=contact you about your booking` |
| Submit button | `button[type="submit"]` |
| Login tab | `button:has-text('Login')` |

## Available Actions

1. **Login** — fill form, submit → redirect to `/` if successful
2. **Sign Up** — switch tab, fill form, submit → redirect to `/` if successful
3. **Switch tabs** — toggle between Login and Sign Up

## Navigation

- **From:** Any page requiring auth (redirected to `/auth?callbackUrl=...`)
- **Login success:** `/` (home)
- **Signup success:** `/` (home)
- **Failure:** Error displayed (toast or inline field error)

## Validation

- Invalid email → field error or form error (`[role="alert"]`)
- Non-existent user → generic error shown
- Duplicate email signup → `text=Email already exists`
- Empty fields → validation error

## Expected

- Heading visible
- Tab switch works
- Form submission redirects away from `/auth`
- Error messages appear for invalid input
- Session cookie set after successful login

## Validation Checklist

- [ ] Page loads with Login tab active
- [ ] Tab switch to Sign Up works
- [ ] Login with valid account redirects to `/`
- [ ] Sign Up with new email creates account and redirects to `/`
- [ ] Sign Up with duplicate email shows error
- [ ] Invalid email shows validation error
- [ ] Session cookie set after login
- [ ] No console errors
