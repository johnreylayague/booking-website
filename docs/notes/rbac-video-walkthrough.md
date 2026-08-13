# RBAC — Walkthrough (4 Scenes)

**Audience:** developers learning the database RBAC design from scratch.
**Read this once top-to-bottom, or open `rbac-walkthrough.html` in a browser for the animated version.**

This walks through **4 scenes** that together cover the whole RBAC system. Each scene lists the **tables that get a new row** and the **step-by-step data flow** the runtime uses.

> Source of truth: `prisma/schema.prisma:145-269`, `prisma/seed.ts`, `lib/auth/permissions*.ts`.

---

## Scene 1 — The Chain (mental model)

**The whole RBAC system is one question:**

> *"Does this user hold this permission?"*

The database answers it by walking this chain:

```
user ─► auth_user_group ─► auth_group ─► auth_group_role ─► auth_role ─► auth_role_permission ─► auth_permission
  │
  └► auth_user_role ─► auth_role ─► auth_role_permission ─► auth_permission   (exceptional, no group)
```

**Tables in plain English:**

| Color | Table | Holds |
|---|---|---|
| yellow | `user` | an account created by Better Auth |
| orange | `auth_group` | a team bucket: `administrators`, `customers`, `staff-team`, `super-admins` |
| purple | `auth_user_group` | just `userId + groupId` (join) |
| purple | `auth_group_role` | just `groupId + roleId` (join) |
| pink   | `auth_role` | a responsibility label: `admin`, `staff`, `customer`, `super-admin` |
| purple | `auth_role_permission` | just `roleId + permissionId` (join) |
| green  | `auth_permission` | one allowed action — key like `bookings.update` |
| purple | `auth_user_role` | just `userId + roleId` (exceptional join, no group) |

**Why this shape?** Each table holds *one kind of thing*. One role for many groups. One group for many users. One permission for many roles. Every check is a database lookup — no `if/else` ladder.

---

## Scene 2 — New user signs up

**What happens:** a visitor hits `/auth/sign-up`, fills the form, clicks submit.
**Files:** `lib/actions/auth-actions.ts:20-116`, `prisma/seed.ts:127-205`.

### Tables inserted — exactly 2 rows

```sql
-- 1. Better Auth creates the user row
INSERT INTO user (id, email, name)
VALUES ('usr_alice_001', 'alice@example.com', 'Alice');

-- 2. lib/actions/auth-actions.ts:69-88 auto-assigns to the customers group
INSERT INTO auth_user_group (userId, groupId)
VALUES ('usr_alice_001', (SELECT id FROM auth_group WHERE slug = 'customers'));
```

### The chain that lights up for free

```
Alice (user)
  └─► [customers]      (auth_user_group, just inserted)
        └─► [customer] (auth_group_role, seeded link)
              └─► [profile.view, profile.update,
                   bookings.create, bookings.view]
                  (auth_role_permission, seeded keys)
```

### Flow at runtime

```
[Browser] POST /auth/sign-up
  └─[Better Auth]   creates the user row
  └─[auth-actions]  upserts auth_user_group { customers }
        ▼
[Later, any page]  getUserPermissions(alice.id)
  └─[prisma deep include]    alice → customer group → customer role → 4 permission keys
  └─[hasPermission]          e.g. hasPermission(perms, 'bookings.create') → true
```

### What Alice can do

- ✅ view profile, edit profile, view bookings, create bookings
- ❌ delete anything, view `/admin`, view `/staff`

---

## Scene 3 — Admin route gate (allowed vs denied)

**What happens:** two different users both type `/admin/courts` into the address bar. The runtime answers differently for each.

**Files:** `proxy.ts:18-26`, `app/(protected)/admin/layout.tsx:10`, `lib/auth/actions.ts:22-45`, `lib/auth/permissions.ts:11-100`.

### The gate

```
[Browser] GET /admin/courts
  └─[proxy.ts:20]  (Edge runtime, cookie check only)
       │ if no session cookie → 302 /auth/admin/login
       └─[admin/layout.tsx:10] await requireAdmin()
            └─[lib/auth/actions.ts:35] requireAdmin()
                 └─[lib/auth/actions.ts:22] requirePermission('admin.access')
                      ├─[requireAuth()] session OK ✓
                      └─[can(userId, 'admin.access')]
                           └─[getUserPermissions] prisma deep include
                           └─[hasPermission]     exact match OR resource.* wildcard
```

### Admin user: ALLOWED

The seeded admin (`admin@courtaccess.local`) joined the `administrators` group via seed.

```
admin@courtaccess.local
  └─► [administrators]      (auth_user_group, seeded)
        └─► [admin]         (auth_group_role, seeded)
              └─► [users.*, bookings.*, settings.*,
                   reports.view, customers.view,
                   profile.view, profile.update,
                   admin.access]   (auth_role_permission, seeded)
```

`hasPermission(['...', 'admin.access'], 'admin.access')` → **true** → page renders.

### Customer user: DENIED → `/forbidden`

The seeded customer (`test@example.com`) joined the `customers` group via seed.

```
test@example.com
  └─► [customers]      (auth_user_group, seeded)
        └─► [customer] (auth_group_role, seeded)
              └─► [profile.view, profile.update,
                   bookings.create, bookings.view]
```

`hasPermission(['profile.view', 'profile.update', 'bookings.create', 'bookings.view'], 'admin.access')`:

- direct match `admin.access`? **no**
- wildcard `admin.*`? **no**
- **→ false** → `redirect('/forbidden')` (`lib/auth/actions.ts:26`)

### What this proves

A single seeded value (`admin.access`) is enough to separate admins from non-admins. The runtime doesn't care about group names or role names — it only cares about the permission key.

---

## Scene 4 — Temporary direct promotion (exceptional path)

**What happens:** a contractor needs admin access for two days. We don't add them to the `administrators` group — we promote them directly.

**Files:** `lib/auth/permissions.ts:11-73` (the merging logic).

### The single row

```sql
-- One row, no group involved
INSERT INTO auth_user_role (userId, roleId)
VALUES ('usr_deborah_002', (SELECT id FROM auth_role WHERE slug = 'admin'));
```

### Why this works — `getUserPermissions` reads BOTH paths

```ts
// lib/auth/permissions.ts:11-73 — simplified

const permSet = new Set<string>();

// Path 1: user → groups → roles → permissions
for (const ug of user.userGroups) {
  for (const gr of ug.group.groupRoles) {
    for (const rp of gr.role.permissions) {
      permSet.add(rp.permission.key);
    }
  }
}

// Path 2: user → roles → permissions  (this is what just unlocked Deborah)
for (const ur of user.userRoles) {
  for (const rp of ur.role.permissions) {
    permSet.add(rp.permission.key);
  }
}

return [...permSet];
```

### Permission keys Deborah now holds

Because the `admin` role has `admin.*` (a wildcard), and `hasPermission` treats `admin.*` as covering every `admin.action`:

- `admin.*` (wildcard — covers `admin.access`, `admin.delete`, etc.)
- `users.*`, `bookings.*`, `settings.*` (three more wildcards)
- `reports.view`, `customers.view`, `profile.view`, `profile.update`
- `admin.access`, `staff.access`

**Asking for any of these returns true**, even though no row explicitly grants them — that's the wildcard resolution in `lib/auth/permissions.ts:89-100`.

### When to use this vs the group path

| Use direct role (`auth_user_role`) when… | Use a group (`auth_user_group`) when… |
|---|---|
| One person, short-term, exception | Onboarding a whole team |
| Debug access for one developer | Adding a new staff member |
| Emergency fix needs admin power | Creating a recurring job function |
| Building the role is overkill | The group already maps to the role |

**Default to the group.** Reach for the direct grant only when the situation is genuinely exceptional.

---

## Putting it all together — your RBAC cheat sheet

| If you want to… | Do this |
|---|---|
| Let one person access `/admin` quickly | `prisma.userRole.create({ userId, roleId: adminRole.id })` |
| Onboard a whole team | Add a row to `auth_user_group` per person |
| Add a new allowed action | Add a row to `auth_permission` + grant it to the right role via `auth_role_permission` |
| Block a specific user from something | Add the role they were missing, or remove them from the group; don't try to invent "deny" rows |
| Make a role more powerful | Add a `resource.*` wildcard to `auth_role_permission` for that role |
| Add a new route group like `/finance` | Create `finance.access` permission + attach it to the right roles + add a `requireFinance()` helper in `lib/auth/actions.ts` |

---

## Files to read next

| File | Why |
|---|---|
| `docs/notes/forms-demo.html` | Interactive — submit the 8 forms, watch rows appear |
| `docs/notes/crud-demo.html` | Adds a permission-check tool with chain-path tracing |
| `docs/notes/rbac-explained.md` | Long-form reference with every helper and gotcha |
| `prisma/schema.prisma` (lines 145-269) | The actual table definitions |
| `prisma/seed.ts` | What's inserted on first run |
| `lib/auth/permissions.ts` | `getUserPermissions`, `can`, `hasPermission` |
| `lib/auth/actions.ts` | `requireAuth`, `requirePermission`, `requireAdmin`, `requireStaff` |
