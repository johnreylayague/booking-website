# Test Users

## Admin

**Login URL:** `/auth/admin/login`

| Field | Value |
|-------|-------|
| Email | `ADMIN_EMAIL` env var or `admin@example.com` |
| Password | `ADMIN_PASSWORD` env var or `Admin123!` |
| Permissions | `admin.access`, full RBAC access |

**Notes:**
- Set via `.env` file (not committed)
- Required env vars: `ADMIN_EMAIL`, `ADMIN_PASSWORD`
- Default seed values used when env vars not set
- Must have `admin.access` permission seeded in `auth_permission` table

---

## Staff

**Login URL:** `/auth/staff/login`

| Field | Value |
|-------|-------|
| Email | Seeded staff account (not seeded by default — create via admin or seed script) |
| Password | Set at creation time |
| Permissions | `staff.access` |

**Notes:**
- No default staff account seeded — must be created
- Create via admin UI at `/admin/rbac?tab=users` if user creation is permitted
- Or via seed script

---

## Customer

**Login URL:** `/auth` (tabbed UI — use "Login" tab)

| Field | Value |
|-------|-------|
| Email | Self-registered via "Sign Up" tab |
| Password | Set at registration time |
| Permissions | `customers.access` |

**Notes:**
- No default customer account — use Sign Up tab to create one
- Use unique email per test run: `test${Date.now()}@example.com`
- Password: any valid string (existing tests use `password123`)
- Phone field optional during signup

---

## Environment Variables

```bash
# .env (never commit this file)
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=Admin123!
```

---

## Session Verification

After login, verify session via:

```typescript
const response = await page.request.get('/api/auth/get-session');
expect(response.ok()).toBeTruthy();
const session = await response.json();
expect(session).not.toBeNull();
expect(session.user.email).toBe(expectedEmail);
```

Session cookie name pattern: `session_token` (check with `page.context().cookies()`).

---

## Seed Dependencies

The admin tests assume the following are seeded:

- `admin.access`, `staff.access`, `customers.access` permissions in `auth_permission`
- Admin role with `admin.access` permission
- Customer role with `customers.access` permission
- Admin user with email matching `ADMIN_EMAIL` env var
- Pages table populated for sidebar navigation

Run seed before tests if database is empty.
