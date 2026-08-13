# Application Map

Navigation structure discovered from source code. Every route verified.

## Public Routes

```
/ (Home)
  ├── /auth  (Customer login/signup — tabbed UI)
  │     ├── [Login] tab
  │     └── [Sign Up] tab
  ├── /auth/admin/login  (Admin login)
  ├── /auth/staff/login  (Staff login)
  ├── /courts/[id]  (Court detail + booking panel)
  └── /forbidden  (Access denied page)
```

## Protected Routes — Admin

All under `/admin`, require admin session + `admin.access` permission.

```
/admin  (Dashboard)
  ├── /admin/courts  (Manage Courts — CRUD table)
  ├── /admin/bookings  (Bookings — search + table)
  ├── /admin/availability  (Manage Availability — calendar)
  ├── /admin/rbac  (RBAC — 4 tabs)
  │     ├── [Roles] tab  (default)
  │     ├── [Permissions] tab
  │     ├── [Groups] tab
  │     └── [Users] tab
  └── /admin/pages  (Pages — sort order management)
```

Sidebar navigation driven by `Page` table + user permissions.

## Protected Routes — Customer

```
/customer/bookings  (My Bookings)
  ├── [Upcoming] tab  (default)
  ├── [Past] tab
  └── [Cancelled] tab

/customer/profile  (Profile — edit form)
```

Customer routes accessed after login via `/auth` (customer tabbed auth).

## Protected Routes — Staff

```
/staff  (Staff dashboard — placeholder, minimal UI)
```

Staff login via `/auth/staff/login`.

## Navigation Flow

### Admin
```
/auth/admin/login
  → /admin  (post-login redirect)
    → any /admin/* page (sidebar navigation)
    → /forbidden (if no permission)
```

### Staff
```
/auth/staff/login
  → /staff  (post-login redirect)
```

### Customer
```
/  (public home)
  → /auth  (Login or Sign Up tab)
    → /  (customer home, post-login redirect)
      → /courts/[id]  (browse courts)
        → /checkout  (requires auth — redirects to /auth if not logged in)
      → /customer/bookings
      → /customer/profile
```

## Redirect Behavior

- Unauthenticated access to any `/admin/*` → `/auth/admin/login?callbackUrl=...`
- Unauthenticated access to any `/staff/*` → `/auth/staff/login?callbackUrl=...`
- Unauthenticated access to any `/customer/*` → `/auth/customer?callbackUrl=...`
- Unauthenticated access to `/checkout` → `/auth/customer?callbackUrl=...`
- Forbidden (no permission) → `/forbidden`

## Role Summary

| Role | Login Route | Dashboard | Permissions |
|------|-------------|-----------|-------------|
| Admin | `/auth/admin/login` | `/admin` | `admin.access` |
| Staff | `/auth/staff/login` | `/staff` | `staff.access` |
| Customer | `/auth` (tabbed) | `/` | `customers.access` |
