# User Workflows

Real user journeys discovered from the application.

---

## Admin: Login and Dashboard

```
Start: /auth/admin/login

1. Fill input[name="email"]
2. Fill input[name="password"]
3. Click button[type="submit"] or button matching /sign in/i
4. Wait for redirect to /admin (URL pattern: /\/admin(\/|$)/)
5. Verify heading "Admin Dashboard" visible
6. Verify stat cards: Today's Bookings, Today's Revenue, Total Courts, Upcoming Bookings
7. Verify Recent Bookings table with columns: Reference, Court, Date, Amount, Status
```

**Assumptions:** Seed has admin user + `admin.access` permission seeded.

---

## Admin: Courts CRUD

```
Start: /admin/courts (requires login)

1. Verify page heading "Manage Courts"
2. Verify "Add Court" button visible
3. Verify table visible with court rows
4. Click "Add Court" button
5. Fill add court form (name, sport type, price, etc.)
6. Submit and verify new row appears in table

Edit flow:
1. Click edit button on a court row (edit icon/button in actions cell)
2. Modify a field in the edit dialog
3. Save and verify the change reflected in the table

Delete flow:
1. Click delete button on a court row
2. Confirm deletion in dialog
3. Verify court removed from table
```

**Notes:** Pagination and search also available on this page.

---

## Admin: Bookings Management

```
Start: /admin/bookings (requires login)

1. Verify page heading contains "Bookings"
2. Verify table visible with booking rows
3. Verify search input available
4. Search by reference number and verify results filter
```

---

## Admin: Availability Management

```
Start: /admin/availability (requires login)

1. Verify page heading "Manage Availability"
2. Verify calendar grid visible ([role="grid"])
3. Click on an available date
4. Set or modify operating hours
5. Save and verify
```

---

## Admin: RBAC — Roles Tab

```
Start: /admin/rbac (requires login)

1. Verify heading "Roles & Permissions"
2. Verify "Roles" tab is active by default
3. Verify system roles visible: "Administrator", "Customer"
4. Click "Add Role" button
5. Fill slug, name, description fields
6. Submit and verify new role appears in table

System roles (Administrator, Customer) should NOT be deletable.
```

---

## Admin: RBAC — Permissions Tab

```
Start: /admin/rbac?tab=permissions

1. Click "Permissions" tab
2. Verify URL contains tab=permissions
3. Verify permission entries visible (e.g. "users.view", "bookings.view")
4. Click "Add Permission" button
5. Fill resource and action fields
6. Submit and verify new permission appears
```

---

## Admin: RBAC — Groups Tab

```
Start: /admin/rbac?tab=groups

1. Click "Groups" tab
2. Verify URL contains tab=groups
3. Verify system groups visible: "Administrators", "Customers"
4. Click "Add Group" button
5. Fill slug, name, description
6. Submit and verify new group appears
```

---

## Admin: RBAC — Users Tab

```
Start: /admin/rbac?tab=users

1. Click "Users" tab
2. Verify URL contains tab=users
3. Verify user list visible (includes admin@example.com if seeded)
```

---

## Admin: Pages Sort Order

```
Start: /admin/pages (requires login)

1. Verify pages list visible
2. Drag or reorder pages to change sort order
3. Save and verify new order persisted
```

---

## Customer: Sign Up

```
Start: /auth

1. Click "Sign Up" tab
2. Fill input[name="name"]
3. Fill input[name="email"]
4. Fill input[name="password"]
5. Optionally fill phone field (if present)
6. Click button[type="submit"]
7. Wait for redirect away from /auth (URL no longer contains /auth)
8. Verify session cookie set
9. Verify redirected to home (/)
```

**Notes:** Duplicate email should show "Email already exists" error.

---

## Customer: Login

```
Start: /auth

1. Fill input[name="email"] (pre-registered email)
2. Fill input[name="password"]
3. Click button[type="submit"]
4. Wait for redirect away from /auth
5. Verify redirected to home (/)
6. Verify session active via /api/auth/get-session
```

---

## Customer: Browse Courts

```
Start: / (home page)

1. Verify heading "Find Your Court"
2. Verify court cards visible ([href^="/courts/"])
3. Verify stats bar: Courts count, Venues count, Sports count, Avg Rating
4. Click on a court card
5. Verify court detail page loads at /courts/[id]
```

---

## Customer: Book a Court

```
Start: /courts/[id] (court detail page)

1. Verify heading (court name)
2. Verify calendar visible [role="grid"]
3. Click on a future date button (not disabled)
4. Wait for time slots to appear (buttons containing :00)
5. Click a time slot
6. Verify "Book Now" button appears
7. Click "Book Now"
   - If logged in: redirect to /checkout
   - If not logged in: redirect to /auth/customer?callbackUrl=...
```

---

## Customer: View/Manage Bookings

```
Start: /customer/bookings (requires login)

1. Verify heading "My Bookings"
2. Verify tabs: "Upcoming", "Past", "Cancelled"
3. Upcoming tab is default — verify booking cards/rows
4. Click each tab and verify content changes
```

**If not logged in:** redirects to `/auth/customer?callbackUrl=/customer/bookings`

---

## Customer: Edit Profile

```
Start: /customer/profile (requires login)

1. Verify heading "Profile"
2. Verify table visible with current user data
3. Verify form fields: #fullName, #email, #phoneNumber
4. Verify "Save Changes" button
5. Verify "Logout" button
6. Modify #fullName and save
7. Verify "Profile updated successfully" toast
8. Test validation: too short name, invalid email, email too long
```

**Validation messages:**
- `Full name must be at least 2 characters`
- `Invalid email address`
- `Email must be at most 100 characters`

**If not logged in:** redirects to `/auth/customer?callbackUrl=/customer/profile`

---

## Customer: Logout

```
1. Navigate to /customer/profile
2. Click "Logout" button
3. Verify session cleared
4. Verify redirected to /auth or /
5. Verify /customer/bookings now redirects to login
```

---

## Staff: Login

```
Start: /auth/staff/login

1. Fill input[name="email"]
2. Fill input[name="password"]
3. Click button[type="submit"]
4. Wait for redirect to /staff
5. Verify /staff page loads
```

---

## Error: Access Forbidden

```
1. Attempt to access /admin/* without admin session or permission
2. Verify redirect to /forbidden
3. Verify "Access Denied" or similar message
```
