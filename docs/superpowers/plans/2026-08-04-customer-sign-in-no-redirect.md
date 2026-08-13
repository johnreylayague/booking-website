# Customer Sign-In — No Redirect for Non-Customers (Option B)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When an admin/staff clicks "Sign In" on the navbar, they land on `/auth/customer` and see the sign-in form. Admins/staff are only redirected from auth routes matching their own role.

**Architecture:** Path-aware redirect in the auth layout. If the signed-in user has `customers.access` and visits `/auth/customer` → redirect to `/`. If they have `admin.access` and visit `/auth/admin` → redirect to `/admin`. Otherwise let them through. No files deleted.

**Tech Stack:** Next.js 16 App Router (Server Component layout), `headers()` for pathname, `getSessionUserDTO()` + `getUserPermissions()` for role check.

---

## Background — Why Option B

The current flow when an admin clicks "Sign In" on `/`:

1. Homepage renders `GuestNavbar` because the admin lacks `customers.access` — `components/shared/navbar.tsx` catches the `ForbiddenError` and falls through to the guest chrome.
2. `GuestNavbar` shows a `<Link href="/auth/customer">`.
3. `app/(public)/auth/layout.tsx` calls `getAuthState()`, which returns `{ signedIn: true, dashboard: '/admin' }` for the admin.
4. Layout calls `redirect('/admin')`. The customer sign-in form is never rendered.

**Option B:** The redirect is path-aware. Signed-in users are only redirected away from auth routes matching their own role:
- Admin at `/auth/admin/login` → redirect to `/admin`
- Admin at `/auth/customer` → see form (no `customers.access`)
- Customer at `/auth/customer` → redirect to `/`

**Why no deletions:** `getAuthState`, `AUTH_DASHBOARDS`, and `AUTH_PERMISSIONS` stay unused in this file but are left intact — no files are deleted.

---

## File Structure

| File | Action | Responsibility |
| --- | --- | --- |
| `app/(public)/auth/layout.tsx` | **Modify** | Path-aware redirect — signed-in users redirected only from auth routes matching their own role. |
| `services/auth-service.ts` | Untouched | No changes. |
| `constants/auth-dashboards.ts` | Untouched | No changes. |
| `constants/auth-permissions.ts` | Untouched | `AUTH_PERMISSIONS.ADMIN_ACCESS`, `CUSTOMER_ACCESS`, `STAFF_ACCESS` used by the layout check. |
| `data/auth.ts` | Untouched | `getSessionUserDTO` called in layout. |
| `data/permissions-dto.ts` | Untouched | `getUserPermissions` used by the new layout check. |

---

## Global Constraints

- **Always braces** — `docs/context/RULES.md` — never single-line `if`.
- **Manual testing, no Playwright** — user verifies by hand.
- **Commit without prompting** — auto-memory `booking-website-no-precommit-gating`.
- **Stop after summary** — auto-memory `booking-website-explanation-threshold`.

---

## Task 1: Make `app/(public)/auth/layout.tsx` redirect conditional (Option B)

**Files:**
- Modify: `app/(public)/auth/layout.tsx`

**Interfaces:**
- Consumes: `headers()` from `next/headers`, `getSessionUserDTO()` from `@/data/auth`, `getUserPermissions()` from `@/data/permissions-dto`, `hasPermission()` from `@/data/dto-helpers`, `AUTH_PERMISSIONS.ADMIN_ACCESS`, `CUSTOMER_ACCESS`, `STAFF_ACCESS` from `@/constants/auth-permissions`, `AUTH_DASHBOARDS` from `@/constants/auth-dashboards`
- Produces: Updated `AuthLayout` server component that path-aware redirects

- [ ] **Step 1: Read `app/(public)/auth/layout.tsx` before editing**

Confirm the current redirect logic at lines 20-24.

- [ ] **Step 2: Edit the redirect block**

Replace the unconditional redirect:

```tsx
// BEFORE (buggy)
const state = await getAuthState();
if (state.signedIn) {
  redirect(state.dashboard);
}
```

With a path-aware conditional redirect:

```tsx
// AFTER (Option B)
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getSessionUserDTO } from '@/data/auth';
import { getUserPermissions } from '@/data/permissions-dto';
import { hasPermission } from '@/data/dto-helpers';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserDTO();
  if (!user) return <>{children}</>;

  const pathname = (await headers()).get('x-invoke-path') ?? '';
  const perms = await getUserPermissions(user.id);

  // Admin visiting admin auth page → go to admin dashboard
  if (pathname.startsWith('/auth/admin') && hasPermission(perms, AUTH_PERMISSIONS.ADMIN_ACCESS)) {
    redirect(AUTH_DASHBOARDS.ADMIN);
  }
  // Staff visiting staff auth page → go to staff dashboard
  if (pathname.startsWith('/auth/staff') && hasPermission(perms, AUTH_PERMISSIONS.STAFF_ACCESS)) {
    redirect(AUTH_DASHBOARDS.STAFF);
  }
  // Customer visiting customer auth page → go to customer dashboard
  if (pathname.startsWith('/auth/customer') && hasPermission(perms, AUTH_PERMISSIONS.CUSTOMER_ACCESS)) {
    redirect(AUTH_DASHBOARDS.CUSTOMER);
  }

  return <>{children}</>;
}
```

**Why this approach:**
- Path-aware: only redirects users from auth routes matching their own role.
- Admin at `/auth/customer` → no `customers.access` → sees form.
- Uses `AUTH_DASHBOARDS` constants — no hardcoded path strings.
- Uses `hasPermission()` — same pattern as `requirePageAccess`.

- [ ] **Step 3: Verify build**

Run: `npx tsc --noEmit`
Expected: zero errors.

- [ ] **Step 4: Commit**

```bash
git add app/\(public\)/auth/layout.tsx
git commit -m "feat(auth): only redirect customers with customers.access from /auth/customer"
Co-Authored-By: Claude <noreply@anthropic.com>
```

---

## Manual Verification

Run through these scenarios in a browser at `http://localhost:3000` (`npm run dev`):

| # | Steps | Expected result |
| --- | --- | --- |
| 1 | Sign out. On `/`, click "Sign In" in the navbar. | Lands on `/auth/customer`. Form renders. |
| 2 | Sign in as admin. On `/`, click "Sign In". | Lands on `/auth/customer`. Form renders. **No** redirect to `/admin`. This is the user's reported case. |
| 3 | Sign in as staff. On `/`, click "Sign In". | Lands on `/auth/customer`. Form renders. **No** redirect to `/staff`. |
| 4 | Sign in as admin. Visit `/auth/admin/login`. | Redirected to `/admin`. |
| 5 | Sign in as staff. Visit `/auth/staff/login`. | Redirected to `/staff`. |
| 6 | Sign in as customer. Visit `/auth/customer`. | Redirected to `/`. |
| 7 | Sign in as admin. Visit `/auth/staff/login`. | Staff auth form renders. (No staff access — see staff form.) |
| 8 | Sign in flow still works: on `/auth/customer`, submit as a valid customer. | Redirects to `/`. |

**Acceptance:** scenarios 2, 3, 7 show the form instead of redirecting to wrong dashboard. Scenarios 4, 5, 6 confirm same-role redirects work.

---

## Self-Review Checklist

- [ ] Layout redirects admin from `/auth/admin` to `/admin`, staff from `/auth/staff` to `/staff`, customer from `/auth/customer` to `/`.
- [ ] Admin at `/auth/customer` sees form (no `customers.access`).
- [ ] Staff at `/auth/customer` sees form (no `customers.access`).
- [ ] No `getAuthState()` or `dashboard` field in the layout.
- [ ] `npx tsc --noEmit` clean after the change.
- [ ] No files deleted.
