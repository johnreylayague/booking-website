# Selector Strategy

## Priority Order

Use selectors in this order of preference:

1. **`data-testid`** — add to components when no stable semantic selector exists
2. **`page.getByRole()` / `page.getByLabel()` / `page.getByText()`** — semantic, accessible
3. **`input[name="..."]`** — for form fields with name attribute
4. **`button[type="submit"]`** — for form submission buttons
5. **`button:has-text('...')`** — for buttons by visible label text
6. **CSS selectors** — last resort only

---

## Common Selectors Discovered

### Auth Forms

| Element | Selector |
|---------|----------|
| Email input | `input[name="email"]` |
| Password input | `input[name="password"]` |
| Name input (signup) | `input[name="name"]` |
| Phone input (signup) | `#signup-phone` |
| Submit button | `button[type="submit"]` |
| Login tab | `button:has-text('Login')` |
| Sign Up tab | `button:has-text('Sign Up')` |
| Sign In button (admin/staff) | `button:has-text(/sign in/i)` |

### Headings

| Page | Selector |
|------|----------|
| Home | `h1:has-text('Find Your Court')` |
| Admin Dashboard | `h1:has-text('Admin Dashboard')` |
| Manage Courts | `h1:has-text('Manage Courts')` |
| Bookings | `h1:has-text('Bookings')` |
| Manage Availability | `h1:has-text('Manage Availability')` |
| RBAC | `h1:has-text(/roles & permissions/i)` |
| My Bookings | `h1:has-text('My Bookings')` |
| Profile | `h1:has-text('Profile')` |
| Forbidden | `h1:has-text('Access Denied')` (verify) |

### RBAC Tabs

| Tab | Selector |
|-----|----------|
| Roles | `page.getByRole('tab', { name: 'Roles' })` |
| Permissions | `page.getByRole('tab', { name: 'Permissions' })` |
| Groups | `page.getByRole('tab', { name: 'Groups' })` |
| Users | `page.getByRole('tab', { name: 'Users' })` |

### RBAC Buttons

| Action | Selector |
|--------|---------|
| Add Role | `page.getByRole('button', { name: /add role/i })` |
| Add Permission | `page.getByRole('button', { name: /add permission/i })` |
| Add Group | `page.getByRole('button', { name: /add group/i })` |
| Add User | `page.getByRole('button', { name: /add user/i })` |

### Profile Form

| Field | Selector |
|-------|----------|
| Full Name | `#fullName` |
| Email | `#email` |
| Phone Number | `#phoneNumber` |
| Save Changes | `button:has-text('Save Changes')` |
| Logout | `button:has-text('Logout')` |

### Tables

| Element | Selector |
|---------|----------|
| Any table | `page.locator('table')` |
| Table row | `page.getByRole('row')` |
| Table header cell | `page.getByRole('columnheader')` |
| Table cell | `page.getByRole('cell')` |

### Calendar

| Element | Selector |
|---------|----------|
| Calendar grid | `[role="grid"]` |
| Enabled date | `[role="grid"] button:not([disabled])` |
| Time slot | `button:has-text(':00')` |

### Court Cards

| Element | Selector |
|---------|----------|
| Court card link | `[href^="/courts/"]` |

### Customer Bookings Tabs

| Tab | Selector |
|-----|----------|
| Upcoming | `button:has-text('Upcoming')` |
| Past | `button:has-text('Past')` |
| Cancelled | `button:has-text('Cancelled')` |

### Book Now Button

| Element | Selector |
|---------|----------|
| Book Now | `button:has-text('Book Now')` |

---

## Missing `data-testid` Recommendations

The following should ideally have `data-testid` attributes added for test stability:

| Component | Recommended `data-testid` |
|-----------|--------------------------|
| Add Court button | `add-court` |
| Edit Court button (per row) | `edit-court-${courtUuid}` |
| Delete Court button (per row) | `delete-court-${courtUuid}` |
| Add Role button | `add-role` |
| Edit Role button (per row) | `edit-role-${roleId}` |
| Add Permission button | `add-permission` |
| Add Group button | `add-group` |
| User row action | `user-actions-${userId}` |
| Save Changes (profile) | `save-profile` |
| Logout button | `logout` |
| Booking card | `booking-${bookingId}` |
| Book Now button | `book-now` |

**Do not use these identifiers in tests yet** — they need to be added to the components first.

---

## Toast Notifications

Success/error toasts use Sonner (`sonner`). Selector:

```typescript
// Wait for toast text
await expect(page.locator('[data-sonner-toaster]').locator('text=Success message')).toBeVisible();
```

---

## Console Error Checking

After key actions (form submissions, navigation), check for console errors:

```typescript
const errors: string[] = [];
page.on('console', msg => {
  if (msg.type() === 'error') errors.push(msg.text());
});
// ... perform action ...
expect(errors).toHaveLength(0);
```
