# Auth TODO List

**Last Updated:** 2026-07-25

## Overview

Outstanding tasks for completing the auth migration and adding role-based access control.

---

## 1. Implement User Roles with Better-Auth Admin Plugin

**Status:** Not Started
**Priority:** High

### Research Findings

Better-auth provides two options for roles/access control:

1. **`customSession` plugin** — Extend session with custom fields like roles
2. **`admin` plugin** — Built-in admin features: user management, role management, ban/unban, impersonation, access control

**Admin Plugin Features:**
- Create/delete/list users
- Manage user roles
- Ban/unban users
- Impersonate users
- Flexible access control system with custom permissions/roles beyond default "admin" and "user"

**Sources:**
- [Better-Auth Admin Plugin Docs](https://better-auth.com/docs/plugins/admin)
- [GitHub Discussion on Roles](https://github.com/better-auth/better-auth/discussions/4239) - Default roles based on signup source

### Two Approaches

| Approach | Use Case | Complexity |
|----------|----------|------------|
| **A. customSession only** | Simple role in session | Lower |
| **B. admin plugin** | Full user management, roles, permissions | Higher |

**Recommendation for this project:** Start with **Approach A (customSession only)** — simpler, store roles in Profile table. The admin plugin can be added later if user management UI is needed.

### Tasks

- [ ] Add `role` field to `Profile` model in Prisma schema
- [ ] Create `Role` enum (CUSTOMER, ADMIN)
- [ ] Update `lib/auth.ts` with `customSession` plugin
- [ ] Update `getSession()` return type to include `role`
- [ ] Uncomment admin role check in `app/(protected)/admin/layout.tsx`
- [ ] Add role to session type in `lib/actions/auth-actions.ts`
- [ ] Test role propagation in session

### Future: Admin Plugin (if needed)

```ts
import { admin } from "better-auth/plugins";

export const auth = betterAuth({
  plugins: [
    nextCookies(),
    admin(),  // Full admin features
  ],
});
```

This adds endpoints like:
- `POST /admin/user/create`
- `POST /admin/user/list`
- `POST /admin/user/ban`
- `POST /admin/role/create`

**Setup in `lib/auth.ts`:**

```ts
import { customSession } from "better-auth/plugins";

export const auth = betterAuth({
  // ... existing config
  plugins: [
    nextCookies(),
    customSession(async ({ user, session }) => {
      // TODO: Fetch user roles from Profile table
      const profile = await prisma.profile.findUnique({
        where: { email: user.email }
      });
      const role = profile?.role ?? 'CUSTOMER';
      return {
        user: { ...user, role },
        session,
      };
    }),
  ],
});
```

### Tasks

- [ ] Add `role` field to `Profile` model in Prisma schema
- [ ] Create `Role` enum (CUSTOMER, ADMIN)
- [ ] Update `lib/auth.ts` with `customSession` plugin
- [ ] Update `getSession()` return type to include `role`
- [ ] Uncomment admin role check in `app/(protected)/admin/layout.tsx`
- [ ] Add role to session type in `lib/actions/auth-actions.ts`
- [ ] Test role propagation in session

---

## 2. Better-Auth Table ID Types

**Status:** Research Complete
**Priority:** Low (Decision Needed)

### Research Findings

| Topic | Finding |
|-------|---------|
| Default ID type | `String` (random string, not UUID) |
| Auto-increment Int | Not natively supported by better-auth |
| BIGINT IDs | Issue #5657 requests this; not default |
| Custom ID generation | Supported via adapter configuration |

**Sources:**
- [Better-Auth database docs](https://better-auth.com/docs/concepts/database) - "we will generate a normal string type for the id field"
- [GitHub Issue #5657](https://github.com/better-auth/better-auth/issues/5657) - BIGINT columns request
- [Reddit discussion](https://www.reddit.com/r/reactjs/comments/1nvrghb/betterauth_schema_id_types_in_general/) - ID types in general

### Current Schema (from `prisma/schema.prisma`)

```prisma
model User {
  id            String    @id  // String - better-auth default
  // ...
}

model Session {
  id        String   @id  // String - better-auth default
  // ...
}
```

### Decision Needed

| Option | Pros | Cons |
|--------|------|------|
| **A. Keep String IDs** | Native better-auth support, no adapter changes | Less human-readable |
| **B. Switch to Int/BigInt** | Familiar, auto-increment, human-readable | Requires custom adapter, work-around for better-auth |

**Recommendation:** **Option A (Keep String IDs)**
- Better-auth is designed around String IDs
- Switching to Int requires significant adapter customization
- String IDs work fine with MySQL indexing and performance
- The existing UUID fields on business tables (Court, Profile, etc.) already use String/UUID pattern

### If Changing to Int IDs (Future Reference)

```prisma
model User {
  id            Int       @id @default(autoincrement())  // If adapter supports
  // ...
}
```

This would require:
1. Custom database adapter or schema configuration
2. Override better-auth's default ID generation
3. Significant testing to ensure session management works

---

## 3. Admin Role Check (Admin Layout)

**Status:** Pending (Blocked by Task 1)
**Priority:** Medium

Currently in `app/(protected)/admin/layout.tsx`:

```tsx
// TODO: Add admin role check when roles are implemented
// const isAdmin = session.user.role === 'ADMIN';
// if (!isAdmin) redirect('/');
```

After Task 1 is complete, uncomment and implement:

```tsx
const isAdmin = session?.user?.role === 'ADMIN';
if (!isAdmin) redirect('/');
```

---

## 4. Migration: Profile vs User Tables

**Status:** Clarification Needed
**Priority:** Medium

**Current State:**
- `better-auth` creates its own `User` table with minimal fields (id, name, email, emailVerified, image, createdAt, updatedAt)
- App has a `Profile` table with additional fields (fullName, phoneNumber, profileStatus, etc.)

**Question:** Should roles be stored in:
- `Profile` table (app-specific, current thinking)
- `User` table (better-auth native, would require extending better-auth schema)

**Recommendation:** Store in `Profile` table since:
- Roles are app-specific, not auth-system-specific
- Easier to extend without modifying better-auth core
- `Profile` already has app-specific fields

---

## 5. Delete Old Auth Files (Post-Migration Cleanup)

**Status:** In Progress
**Priority:** Low

After all auth migration tasks complete:

- [x] Delete `lib/auth-context.tsx`
- [x] Delete `app/(main)/` directory
- [x] Delete `app/admin/` directory
- [ ] Verify no remaining references to `useAuth` or `AuthProvider`
- [ ] Run `npm run build` to check for errors

---

## 6. Testing Auth Flow

**Status:** Not Started
**Priority:** High

Manual testing checklist:

### Public Routes (No Auth Required)
- [ ] Home page loads at `/`
- [ ] Court detail page loads at `/courts/:id`
- [ ] Auth page loads at `/auth`

### Protected Routes (Auth Required)
- [ ] `/profile` redirects to `/` when logged out
- [ ] `/bookings` redirects to `/` when logged out
- [ ] `/checkout` redirects to `/` when logged out

### Login Flow
- [ ] Login with valid credentials → redirect to home
- [ ] Login with invalid credentials → show error
- [ ] Navbar shows user name + Logout when logged in
- [ ] Logout → redirect to home, navbar shows Sign In

### Admin Routes
- [ ] `/admin` redirects to `/` when logged out
- [ ] `/admin/courts` redirects to `/` when logged out
- [ ] All admin routes accessible when logged in as admin
- [ ] All admin routes redirect when logged in as customer (non-admin)

---

## File Dependencies

```
lib/auth.ts                    # customSession plugin
prisma/schema.prisma          # add role field to Profile
lib/actions/auth-actions.ts    # update getSession() return type
app/(protected)/admin/layout.tsx  # uncomment admin role check
```
