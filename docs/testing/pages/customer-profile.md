# Customer Profile

**URL:** `/customer/profile`

**Purpose:** View and edit customer profile.

**Auth:** Requires customer login. Unauthenticated access redirects to `/auth/customer?callbackUrl=/customer/profile`.

## Elements

| Element | Selector |
|---------|----------|
| Page heading | `h1:has-text('Profile')` |
| Profile table | `table` (view mode) |
| Full Name input | `#fullName` |
| Email input | `#email` |
| Phone Number input | `#phoneNumber` |
| Save Changes button | `button:has-text('Save Changes')` |
| Logout button | `button:has-text('Logout')` |

## Available Actions

1. **Edit profile** — modify fields, save
2. **Logout** — click logout, session cleared
3. **Validation** — test field validation errors

## Validation Messages

| Scenario | Expected message |
|----------|-----------------|
| Name too short (< 2 chars) | `Full name must be at least 2 characters` |
| Invalid email | `Invalid email address` |
| Email too long (> 100 chars) | `Email must be at most 100 characters` |
| Success | `Profile updated successfully` (toast) |

## Navigation

- **From:** Navbar after customer login
- **If not logged in:** Redirects to `/auth/customer?callbackUrl=/customer/profile`

## Expected

- Heading visible
- Form fields pre-filled with current user data
- Logout button present
- Validation errors for invalid input
- Success toast on save

## Validation Checklist

- [ ] Page loads with heading
- [ ] Form fields pre-populated
- [ ] Save Changes works and shows success toast
- [ ] Validation: name min length error shown
- [ ] Validation: invalid email error shown
- [ ] Validation: email max length error shown
- [ ] Logout clears session and redirects
- [ ] Unauthenticated redirect to login works
- [ ] No console errors
